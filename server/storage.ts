/**
 * EstatePulse phase-1 storage adapter: JSON stores -> Supabase Postgres kv_store.
 *
 * Modes (KV_STORAGE_MODE):
 *  - disk (default when DATABASE_URL absent): exact legacy behaviour.
 *  - dual (default when DATABASE_URL set): disk stays authoritative for reads,
 *    every write also upserts to Postgres; on first boot, disk stores seed
 *    missing DB rows only (never overwrite a DB row).
 *  - db: Postgres authoritative (hydrated into memory at boot), disk is only
 *    an emergency fallback if a DB write fails.
 *
 * Sync API on purpose: existing load()/save() call sites stay unchanged.
 * DB writes are queued + coalesced per key; flushStorage() awaits them
 * (tests / graceful shutdown). Secrets come from env only, never logged.
 */
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

export const DATA_DIR = process.env.DATA_DIR || path.resolve(process.cwd(), 'data');

/** Known JSON stores: kv key -> file under DATA_DIR. */
export const KV_STORES: Record<string, string> = {
  users: 'users.json',
  crm: 'crm.json',
  workspace: 'workspace.json',
  autoreplies: 'autoreplies.json',
  calendar: 'calendar.json',
  campaigns: 'campaigns.json',
  'brochures-index': 'brochures.json',
  'secondary-listings': 'secondary-listings.json',
  'news-cache': 'news-cache.json',
  'dld-cache': 'dld-cache.json',
};

export type KvMode = 'disk' | 'dual' | 'db';
export function kvMode(): KvMode {
  const raw = (process.env.KV_STORAGE_MODE || '').toLowerCase();
  if (!process.env.DATABASE_URL && !testDb) return 'disk';
  if (raw === 'db' || raw === 'dual' || raw === 'disk') return raw;
  return 'dual';
}

interface DbClient { query(sql: string, params?: unknown[]): Promise<{ rows: any[] }> }
let pool: DbClient | null = null;
let testDb: DbClient | null = null;
let dbReady = false;
let lastDbErrorCode: string | undefined;
const cache = new Map<string, unknown>();
const pending = new Map<string, unknown>();
let flushing: Promise<void> | null = null;

const clone = <T>(v: T): T => (v === undefined ? v : JSON.parse(JSON.stringify(v)));

export function storageStatus() {
  return {
    mode: kvMode(),
    dbConfigured: Boolean(process.env.DATABASE_URL),
    dbReady,
    pendingWrites: pending.size,
    lastDbErrorCode,
  };
}

/** Test hook: inject a fake DB client; pass null to reset all state. */
export function __setStorageDbForTests(db: DbClient | null) {
  testDb = db; pool = db; dbReady = Boolean(db);
  cache.clear(); pending.clear(); lastDbErrorCode = undefined; flushing = null;
}

async function getDb(): Promise<DbClient | null> {
  if (testDb) return testDb;
  if (pool) return pool;
  if (!process.env.DATABASE_URL) return null;
  const pg: any = await import('pg');
  const Pool = pg.Pool || pg.default?.Pool;
  pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    max: 3,
    // Supabase pooler presents a cert chain Node may not verify by default;
    // TLS stays on, verification relaxed only for the DB connection.
    ssl: /supabase|sslmode=require/.test(process.env.DATABASE_URL)
      ? { rejectUnauthorized: false } : undefined,
  });
  return pool;
}

function readDisk<T>(file: string): T | null {
  try { return JSON.parse(fs.readFileSync(path.join(DATA_DIR, file), 'utf8')) as T; }
  catch { return null; }
}
function writeDisk(file: string, value: unknown) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const target = path.join(DATA_DIR, file);
  const tmp = `${target}.${process.pid}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  try {
    fs.writeFileSync(tmp, JSON.stringify(value, null, 2), { mode: 0o600 });
    fs.renameSync(tmp, target);
  } catch (err) {
    try { fs.unlinkSync(tmp); } catch { /* already gone */ }
    throw err;
  }
}

/**
 * Boot hydration. No-op without DATABASE_URL. Safe to call before listen;
 * failures degrade to disk (dual) and are reported via storageStatus().
 * IMPORTANT (ops): only enable after the Render disk is unlocked and the
 * fallback CRM leads have self-healed — see MIGRATION.md.
 */
export async function initStorage(): Promise<void> {
  if (kvMode() === 'disk') return;
  try {
    const db = await getDb();
    if (!db) return;
    await db.query(
      `CREATE TABLE IF NOT EXISTS kv_store (
         key text PRIMARY KEY,
         value jsonb NOT NULL,
         updated_at timestamptz NOT NULL DEFAULT now()
       )`,
    );
    const { rows } = await db.query('SELECT key, value FROM kv_store');
    for (const r of rows) if (r.key in KV_STORES) cache.set(r.key, r.value);
    // Seed missing rows from disk (first migration boot). ON CONFLICT DO
    // NOTHING: a DB row is never overwritten by an older disk copy.
    for (const [key, file] of Object.entries(KV_STORES)) {
      if (cache.has(key)) continue;
      const disk = readDisk(file);
      if (disk === null) continue;
      await db.query(
        'INSERT INTO kv_store(key, value) VALUES ($1, $2::jsonb) ON CONFLICT (key) DO NOTHING',
        [key, JSON.stringify(disk)],
      );
      cache.set(key, disk);
    }
    dbReady = true; lastDbErrorCode = undefined;
    console.log(`[storage] kv mode=${kvMode()} dbReady keys=${cache.size}`);
  } catch (err: any) {
    dbReady = false;
    lastDbErrorCode = err?.code || 'DB_INIT_FAILED';
    console.error(`[storage] DB init failed (${lastDbErrorCode}); continuing on disk.`);
  }
}

function enqueueDbWrite(key: string, value: unknown) {
  pending.set(key, clone(value));
  if (!flushing) flushing = flushLoop();
}
async function flushLoop(): Promise<void> {
  try {
    while (pending.size) {
      const [key, value] = pending.entries().next().value as [string, unknown];
      pending.delete(key);
      try {
        const db = await getDb();
        if (!db) return;
        await db.query(
          `INSERT INTO kv_store(key, value, updated_at) VALUES ($1, $2::jsonb, now())
           ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`,
          [key, JSON.stringify(value)],
        );
        dbReady = true; lastDbErrorCode = undefined;
      } catch (err: any) {
        lastDbErrorCode = err?.code || 'DB_WRITE_FAILED';
        console.error(`[storage] DB write failed for ${key} (${lastDbErrorCode}); disk fallback kept.`);
        // Emergency disk fallback so a DB outage never loses the write.
        try { writeDisk(KV_STORES[key], value); } catch { /* caller already has disk copy in dual mode */ }
      }
    }
  } finally { flushing = null; }
}
export async function flushStorage(): Promise<void> {
  while (flushing) await flushing;
}

/** Read a JSON store. Disk-authoritative in disk/dual, DB cache in db mode. */
export function readJsonStore<T>(key: string, fallback: T): T {
  const file = KV_STORES[key];
  if (!file) throw new Error(`unknown kv store: ${key}`);
  if (kvMode() === 'db' && cache.has(key)) return clone(cache.get(key)) as T;
  const disk = readDisk<T>(file);
  if (disk !== null) { if (!cache.has(key)) cache.set(key, clone(disk)); return disk; }
  if (cache.has(key)) return clone(cache.get(key)) as T;
  return clone(fallback);
}

/**
 * Write a JSON store. Dual: disk write (throws like legacy code, so CRM's
 * fallback-store path still triggers) + queued DB upsert.
 * DB mode: cache + queued DB upsert; disk only if the DB write later fails.
 */
export function writeJsonStore(key: string, value: unknown): void {
  const file = KV_STORES[key];
  if (!file) throw new Error(`unknown kv store: ${key}`);
  cache.set(key, clone(value));
  const mode = kvMode();
  if (mode !== 'disk') enqueueDbWrite(key, value);
  if (mode !== 'db') writeDisk(file, value);
}

/* ------------------------------------------------------------------ */
/* Disk usage + WhatsApp session cleanup (bounded, creds never touched) */
/* ------------------------------------------------------------------ */

function dirBytes(dir: string, budget = { left: 20000 }): number {
  let total = 0;
  let entries: fs.Dirent[];
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return 0; }
  for (const e of entries) {
    if (budget.left-- <= 0) break;
    const p = path.join(dir, e.name);
    try {
      if (e.isDirectory()) total += dirBytes(p, budget);
      else if (e.isFile()) total += fs.statSync(p).size;
    } catch { /* vanished mid-scan */ }
  }
  return total;
}

export function diskUsage() {
  let totalBytes: number | undefined; let freeBytes: number | undefined;
  try {
    const st: any = (fs as any).statfsSync?.(DATA_DIR);
    if (st) { totalBytes = Number(st.blocks) * Number(st.bsize); freeBytes = Number(st.bavail) * Number(st.bsize); }
  } catch { /* DATA_DIR may not exist yet */ }
  const usedPct = totalBytes && freeBytes !== undefined
    ? Math.round(((totalBytes - freeBytes) / totalBytes) * 1000) / 10 : undefined;
  return {
    totalBytes, freeBytes, usedPct,
    alert: usedPct === undefined ? undefined : usedPct >= 85 ? 'critical' : usedPct >= 70 ? 'warning' : 'ok',
    whatsappBytes: dirBytes(path.join(DATA_DIR, 'whatsapp')),
    brochuresBytes: dirBytes(path.join(DATA_DIR, 'brochures')),
    listingPhotosBytes: dirBytes(path.join(DATA_DIR, 'listing-photos')),
  };
}

const WA_KEEP = /^(creds\.json|settings\.json|conversations\.json)$/;
const WA_STALE = /^(pre-key-\d+|session-.+|sender-key-.+|app-state-sync-key-.+)\.json$/;
/**
 * Bounded Baileys auth cleanup: deletes only stale session/pre-key files
 * older than maxAgeDays, at most maxFiles per run. NEVER deletes creds.json
 * (the linked-device identity) or settings/conversations.
 */
export function cleanupWhatsAppSessions(opts: { maxAgeDays?: number; maxFiles?: number; dryRun?: boolean } = {}) {
  const maxAgeMs = (opts.maxAgeDays ?? 30) * 86400_000;
  const maxFiles = opts.maxFiles ?? 500;
  const root = path.join(DATA_DIR, 'whatsapp');
  let scanned = 0; let deleted = 0; let freedBytes = 0;
  const now = Date.now();
  let users: string[] = [];
  try { users = fs.readdirSync(root); } catch { return { scanned, deleted, freedBytes }; }
  for (const user of users) {
    const auth = path.join(root, user, 'auth');
    let files: string[] = [];
    try { files = fs.readdirSync(auth); } catch { continue; }
    for (const f of files) {
      if (deleted >= maxFiles) return { scanned, deleted, freedBytes };
      scanned++;
      if (WA_KEEP.test(f) || !WA_STALE.test(f)) continue;
      const p = path.join(auth, f);
      try {
        const st = fs.statSync(p);
        if (now - st.mtimeMs < maxAgeMs) continue;
        if (!opts.dryRun) fs.unlinkSync(p);
        deleted++; freedBytes += st.size;
      } catch { /* vanished / locked — skip */ }
    }
  }
  return { scanned, deleted, freedBytes };
}
