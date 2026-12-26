import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import os from 'os';
import path from 'path';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'estatepulse-storage-'));
process.env.DATA_DIR = tmp;
delete process.env.DATABASE_URL;
delete process.env.KV_STORAGE_MODE;
delete process.env.R2_ACCOUNT_ID;

const storage = await import('../server/storage');
const objectstore = await import('../server/objectstore');

function fakeDb(seed: Record<string, unknown> = {}) {
  const rows = new Map(Object.entries(seed));
  return {
    rows,
    async query(sql: string, params: unknown[] = []) {
      if (/^SELECT/i.test(sql.trim()))
        return { rows: [...rows.entries()].map(([key, value]) => ({ key, value })) };
      if (/INSERT INTO kv_store/i.test(sql)) {
        const [key, json] = params as [string, string];
        if (/DO NOTHING/i.test(sql) && rows.has(key)) return { rows: [] };
        rows.set(key, JSON.parse(json));
      }
      return { rows: [] };
    },
  };
}

test('disk mode (no env): legacy file behaviour preserved', () => {
  assert.equal(storage.storageStatus().mode, 'disk');
  storage.writeJsonStore('users', [{ id: 'u1', email: 'a@example.com' }]);
  assert.ok(fs.existsSync(path.join(tmp, 'users.json')));
  assert.deepEqual(storage.readJsonStore('users', []), [{ id: 'u1', email: 'a@example.com' }]);
  assert.equal(objectstore.r2Enabled(), false);
});

test('dual mode: seeds DB from disk, dual-writes, disk stays authoritative', async () => {
  const db = fakeDb();
  storage.__setStorageDbForTests(db as any);
  process.env.KV_STORAGE_MODE = 'dual';
  await storage.initStorage();
  assert.deepEqual(db.rows.get('users'), [{ id: 'u1', email: 'a@example.com' }], 'seeded from disk');
  storage.writeJsonStore('crm', { leads: [{ id: 'l1' }], units: [], settings: {} });
  await storage.flushStorage();
  assert.deepEqual((db.rows.get('crm') as any).leads, [{ id: 'l1' }], 'DB upserted');
  assert.ok(fs.existsSync(path.join(tmp, 'crm.json')), 'disk copy written');
  assert.equal(storage.storageStatus().dbReady, true);
});

test('db mode: reads hydrated DB, writes skip disk', async () => {
  const db = fakeDb({ workspace: { publish: [{ id: 'p1' }], prefs: {} } });
  storage.__setStorageDbForTests(db as any);
  process.env.KV_STORAGE_MODE = 'db';
  await storage.initStorage();
  assert.deepEqual((storage.readJsonStore<any>('workspace', {})).publish, [{ id: 'p1' }]);
  storage.writeJsonStore('campaigns', { u1: [] });
  await storage.flushStorage();
  assert.ok(db.rows.has('campaigns'));
  assert.ok(!fs.existsSync(path.join(tmp, 'campaigns.json')), 'no disk write in db mode');
  storage.__setStorageDbForTests(null);
  delete process.env.KV_STORAGE_MODE;
});

test('whatsapp cleanup: stale session files only, creds never deleted', () => {
  const auth = path.join(tmp, 'whatsapp', 'u1', 'auth');
  fs.mkdirSync(auth, { recursive: true });
  const old = new Date(Date.now() - 60 * 86400_000);
  for (const f of ['creds.json', 'pre-key-1.json', 'session-abc.json', 'settings.json']) {
    fs.writeFileSync(path.join(auth, f), '{}');
    fs.utimesSync(path.join(auth, f), old, old);
  }
  fs.writeFileSync(path.join(auth, 'pre-key-2.json'), '{}'); // recent: keep
  const r = storage.cleanupWhatsAppSessions();
  assert.equal(r.deleted, 2);
  assert.ok(fs.existsSync(path.join(auth, 'creds.json')));
  assert.ok(fs.existsSync(path.join(auth, 'settings.json')));
  assert.ok(fs.existsSync(path.join(auth, 'pre-key-2.json')));
  assert.ok(!fs.existsSync(path.join(auth, 'pre-key-1.json')));
});

test('diskUsage reports sizes and alert level', () => {
  const d = storage.diskUsage();
  assert.ok(typeof d.whatsappBytes === 'number');
  assert.ok(d.whatsappBytes > 0);
  assert.ok(['ok', 'warning', 'critical', undefined].includes(d.alert));
});
