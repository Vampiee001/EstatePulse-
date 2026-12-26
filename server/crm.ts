/**
 * EstatePulse CRM-lite: per-user lead pipeline + inventory import/matching.
 * Persisted to DATA_DIR/crm.json (same single-instance caveat as accounts.ts).
 * Leads are a Starter feature; inventory import + lead matching are Pro
 * (the differentiator that justifies the AED 199 tier). In demo mode
 * (Stripe unconfigured) requireSubscription lets logged-in users through.
 */
import express from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { requireAuth, requireSubscription } from './accounts';
import { rowsFromXlsxBase64, xlsxFromRows } from './xlsx';
import { DATA_DIR, readJsonStore, writeJsonStore } from './storage';
import { qualifyLead, qualifyOffplanLead, buildAutoReply, buildSubmissionSummary, detectJunkLead, DEFAULT_AUTO_REPLY_TEMPLATE } from './leadflow';

export type LeadStatus = 'new' | 'contacted' | 'no_answer' | 'viewing' | 'offer' | 'closed' | 'lost' | 'junk';
const LEAD_STATUSES: LeadStatus[] = ['new', 'contacted', 'no_answer', 'viewing', 'offer', 'closed', 'lost', 'junk'];

interface Lead {
  id: string; userId: string; name: string; contact?: string;
  budgetAED?: number; area?: string; beds?: number;
  status: LeadStatus; notes?: string; source?: string;
  priority?: 'hot' | 'warm' | 'cold'; importedPriority?: 'hot' | 'warm' | 'cold'; interest?: string; sourceKey?: string;
  // Off-plan lead flow (optional, backwards compatible)
  whatsapp?: string; timeline?: string; finance?: string; buyerType?: string;
  viewingIntent?: string; submittedTo?: string; submittedProject?: string;
  submittedAt?: string; submissionSummary?: string; agentName?: string; agentCode?: string;
  readAt?: string; tags?: string; rating?: number; nextFollowUp?: string; country?: string;
  downPayment?: string; paymentPlan?: string; handoverTimeline?: string;
  goldenVisa?: string; bookingTimeline?: string; emirate?: string;
  channels?: string[]; autoRepliedAt?: string; autoReplyChannel?: string; autoReplyInterest?: string;
  junkReason?: string; junkedAt?: string; previousStatus?: LeadStatus;
  sheetSyncedAt?: string; sheetSyncError?: string;
  createdAt: string; updatedAt: string;
}
interface Unit {
  id: string; userId: string; building: string; area?: string;
  beds?: number; priceAED?: number; status?: string; sizeSqft?: number;
  notes?: string; createdAt: string;
}
interface UserSettings { autoReplyTemplate?: string; agentName?: string; agentCode?: string;
  sheetWebhookUrl?: string; sheetUrl?: string; sheetAutoSync?: boolean }
interface CrmStore { leads: Lead[]; units: Unit[]; settings?: Record<string, UserSettings> }

const CRM_FILE = path.join(DATA_DIR, 'crm.json');
// If the primary data disk ever becomes unwritable (full / read-only mount),
// lead saves must not be lost: fall back to a local store that load() merges
// back in, and the next successful primary save self-heals everything.
const FALLBACK_DIR = process.env.DATA_FALLBACK_DIR || path.resolve(process.cwd(), '.data-fallback');
const FALLBACK_FILE = path.join(FALLBACK_DIR, 'crm.json');
let lastSaveErrorCode: string | undefined;
// Failed saves used to leave large .tmp files behind, eating the last disk
// space (ENOSPC) and making every later save fail too. Clear stale tmp
// files on startup; real data files never end in .tmp.
try {
  for (const f of fs.readdirSync(DATA_DIR)) {
    if (f.endsWith('.tmp')) { try { fs.unlinkSync(path.join(DATA_DIR, f)); } catch { /* ignore */ } }
  }
  // Disk nearly full: drop regenerable news/DLD caches (never leads, users,
  // brochures or WhatsApp auth) so lead saves can use the primary store.
  const st: any = (fs as any).statfsSync?.(DATA_DIR);
  const freeBytes = st ? Number(st.bavail) * Number(st.bsize) : Infinity;
  if (freeBytes < 50 * 1024 * 1024) {
    for (const f of ['news-cache.json', 'dld-cache.json']) {
      try { fs.unlinkSync(path.join(DATA_DIR, f)); console.error(`Pruned regenerable cache ${f} (disk low).`); } catch { /* absent */ }
    }
  }
} catch { /* data dir may not exist yet */ }

function readStoreFile(file: string): CrmStore | null {
  try {
    const p = JSON.parse(fs.readFileSync(file, 'utf8'));
    const clean = (rows: any) => (Array.isArray(rows) ? rows.filter((x) => x && typeof x === 'object' && typeof x.id === 'string') : []);
    return { leads: clean(p.leads), units: clean(p.units), settings: p.settings && typeof p.settings === 'object' ? p.settings : {} };
  } catch { return null; }
}
function load(): CrmStore {
  const raw: any = readJsonStore('crm', null);
  const cleanRows = (rows: any) => (Array.isArray(rows) ? rows.filter((x) => x && typeof x === 'object' && typeof x.id === 'string') : []);
  const primary: CrmStore | null = raw && typeof raw === 'object'
    ? { leads: cleanRows(raw.leads), units: cleanRows(raw.units), settings: raw.settings && typeof raw.settings === 'object' ? raw.settings : {} }
    : null;
  const fallback = readStoreFile(FALLBACK_FILE);
  if (!primary && !fallback) return { leads: [], units: [], settings: {} };
  if (!fallback) return primary!;
  if (!primary) return fallback;
  const mergeById = (a: any[], b: any[]) => {
    const seen = new Set(a.map((x) => x.id));
    return [...a, ...b.filter((x) => !seen.has(x.id))];
  };
  return {
    leads: mergeById(primary.leads, fallback.leads),
    units: mergeById(primary.units, fallback.units),
    settings: { ...fallback.settings, ...primary.settings },
  };
}
function writeStoreFile(dir: string, file: string, store: CrmStore) {
  fs.mkdirSync(dir, { recursive: true });
  // Unique tmp name: concurrent saves (intake + sheet sync + WhatsApp) must
  // not rename each other's tmp file away (ENOENT -> HTTP 500).
  const tmp = `${file}.${process.pid}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  try {
    fs.writeFileSync(tmp, JSON.stringify(store, null, 2), { mode: 0o600 });
    fs.renameSync(tmp, file);
  } catch (err) {
    try { fs.unlinkSync(tmp); } catch { /* already gone */ }
    throw err;
  }
}
function save(store: CrmStore) {
  try {
    writeJsonStore('crm', store);
    lastSaveErrorCode = undefined;
  } catch (err: any) {
    lastSaveErrorCode = err?.code || 'WRITE_FAILED';
    console.error(`CRM primary save failed (${lastSaveErrorCode}); writing fallback store so the lead is not lost.`);
    writeStoreFile(FALLBACK_DIR, FALLBACK_FILE, store);
  }
}
/** For /api/health: is the primary data disk writable right now? (cached) */
let writableCache: { at: number; ok: boolean; code?: string } | null = null;
export function crmDataWritable(): { ok: boolean; code?: string } {
  if (writableCache && Date.now() - writableCache.at < 60_000) return writableCache;
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const probe = path.join(DATA_DIR, `.write-probe-${process.pid}`);
    fs.writeFileSync(probe, 'ok');
    fs.unlinkSync(probe);
    writableCache = { at: Date.now(), ok: true };
  } catch (err: any) {
    writableCache = { at: Date.now(), ok: false, code: err?.code || 'WRITE_FAILED' };
  }
  return writableCache;
}
export const crmLastSaveErrorCode = () => lastSaveErrorCode;
const str = (v: unknown, max = 500) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : undefined);
const num = (v: unknown) => {
  const n = typeof v === 'number' ? v : typeof v === 'string' ? parseMoney(v) : NaN;
  return Number.isFinite(n) && n >= 0 ? n : undefined;
};
/** Parse "1,650,000", "AED 1.65M", "1650k", "1.65 million". */
export function parseMoney(v: string): number {
  const s = v.replace(/aed|د\.إ/gi, '').trim().toLowerCase();
  const m = s.match(/([\d][\d,]*\.?\d*)\s*(m|million|k)?/);
  if (!m) return NaN;
  let n = parseFloat(m[1].replace(/,/g, ''));
  if (m[2] === 'm' || m[2] === 'million') n *= 1_000_000;
  else if (m[2] === 'k') n *= 1_000;
  return n;
}
const parseBeds = (v: unknown): number | undefined => {
  if (typeof v === 'number') return v;
  if (typeof v !== 'string') return undefined;
  if (/studio/i.test(v)) return 0;
  const m = v.match(/(\d+(?:\.\d+)?)/);
  return m ? parseFloat(m[1]) : undefined;
};

/** Robust CSV parser: quoted fields, embedded commas/newlines, CRLF, BOM. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = []; let row: string[] = [], field = '', inQ = false;
  const src = text.replace(/^\uFEFF/, '');
  // Pasted-from-Excel rows are tab-separated; some locales use semicolons.
  const firstLine = src.split(/\r?\n/)[0] || '';
  const delim = firstLine.includes('\t') ? '\t' : (!firstLine.includes(',') && firstLine.includes(';') ? ';' : ',');
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (inQ) {
      if (c === '"') { if (src[i + 1] === '"') { field += '"'; i++; } else inQ = false; }
      else field += c;
    } else if (c === '"') inQ = true;
    else if (c === delim) { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && src[i + 1] === '\n') i++;
      row.push(field); field = '';
      if (row.some((f) => f.trim() !== '')) rows.push(row);
      row = [];
    } else field += c;
  }
  row.push(field);
  if (row.some((f) => f.trim() !== '')) rows.push(row);
  return rows;
}

const HEADER_ALIASES: Record<string, string[]> = {
  building: ['building', 'project', 'property', 'title', 'name', 'unit', 'tower', 'development'],
  area: ['area', 'community', 'location', 'district', 'neighbourhood', 'neighborhood'],
  beds: ['beds', 'bedrooms', 'bedroom', 'br', 'type', 'unit type', 'configuration'],
  priceAED: ['price', 'price aed', 'asking price', 'amount', 'sale price', 'rent', 'annual rent'],
  status: ['status', 'availability', 'vacant', 'tenancy', 'occupancy'],
  sizeSqft: ['size', 'sqft', 'sq ft', 'area sqft', 'bua', 'size sqft'],
  notes: ['notes', 'note', 'remarks', 'comment', 'description'],
};

export function unitsFromCsv(text: string, userId: string): { units: Unit[]; skipped: number } {
  const rows = parseCsv(text);
  if (rows.length < 2) return { units: [], skipped: 0 };
  const headers = rows[0].map((h) => h.trim().toLowerCase());
  const col = (key: string) => headers.findIndex((h) => HEADER_ALIASES[key].includes(h));
  const idx = { building: col('building'), area: col('area'), beds: col('beds'),
    priceAED: col('priceAED'), status: col('status'), sizeSqft: col('sizeSqft'), notes: col('notes') };
  // No recognisable header row: assume building,area,beds,price,status order.
  const hasHeader = Object.values(idx).some((i) => i >= 0);
  const dataRows = hasHeader ? rows.slice(1) : rows;
  if (!hasHeader) Object.assign(idx, { building: 0, area: 1, beds: 2, priceAED: 3, status: 4, sizeSqft: 5, notes: 6 });
  const units: Unit[] = []; let skipped = 0;
  for (const r of dataRows.slice(0, 2000)) {
    const building = str(r[idx.building] ?? '', 200);
    if (!building) { skipped++; continue; }
    units.push({
      id: crypto.randomUUID(), userId, building,
      area: idx.area >= 0 ? str(r[idx.area], 120) : undefined,
      beds: idx.beds >= 0 ? parseBeds(r[idx.beds]) : undefined,
      priceAED: idx.priceAED >= 0 ? num(r[idx.priceAED]) : undefined,
      status: idx.status >= 0 ? str(r[idx.status], 60) : undefined,
      sizeSqft: idx.sizeSqft >= 0 ? num(r[idx.sizeSqft]) : undefined,
      notes: idx.notes >= 0 ? str(r[idx.notes], 500) : undefined,
      createdAt: new Date().toISOString(),
    });
  }
  return { units, skipped };
}

function matchUnits(units: Unit[], c: { budgetAED?: number; area?: string; beds?: number }) {
  return units
    .map((u) => {
      let score = 0; const reasons: string[] = [];
      if (c.budgetAED && u.priceAED) {
        if (u.priceAED <= c.budgetAED) { score += 40; reasons.push('within budget'); }
        else if (u.priceAED <= c.budgetAED * 1.1) { score += 20; reasons.push('within 10% of budget'); }
        else return null;
      }
      if (c.area && u.area) {
        const a = c.area.toLowerCase(), b = u.area.toLowerCase();
        if (a.includes(b) || b.includes(a)) { score += 35; reasons.push(`in ${u.area}`); }
      }
      if (c.beds !== undefined && u.beds !== undefined) {
        if (u.beds === c.beds) { score += 25; reasons.push(`${u.beds === 0 ? 'Studio' : `${u.beds}BR`} match`); }
        else if (Math.abs(u.beds - c.beds) === 1) { score += 10; reasons.push('one bed difference'); }
        else return null;
      }
      if (u.status && /vacant|available|ready/i.test(u.status)) { score += 5; reasons.push(u.status); }
      return { unit: u, score, reasons };
    })
    .filter(Boolean)
    .sort((x: any, y: any) => y.score - x.score)
    .slice(0, 20);
}

async function fetchCsvUrl(url: string): Promise<string> {
  let parsed: URL;
  try { parsed = new URL(url); } catch { throw new Error('That does not look like a valid URL.'); }
  if (parsed.protocol !== 'https:') throw new Error('Only https:// CSV links are accepted.');
  const host = parsed.hostname.toLowerCase();
  if (host === 'localhost' || host.endsWith('.local') || /^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|0\.)/.test(host) || host === '::1') {
    throw new Error('That URL points to a private address and cannot be imported.');
  }
  // Turn a normal Google Sheets link into its CSV export.
  const sheet = parsed.href.match(/docs\.google\.com\/spreadsheets\/d\/([\w-]+)/);
  if (sheet) {
    const gid = parsed.searchParams.get('gid') || parsed.hash.match(/gid=(\d+)/)?.[1] || '0';
    parsed = new URL(`https://docs.google.com/spreadsheets/d/${sheet[1]}/export?format=csv&gid=${gid}`);
  }
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 10_000);
  try {
    const res = await fetch(parsed, { signal: ctrl.signal, redirect: 'follow' });
    if (!res.ok) throw new Error(`Could not fetch that sheet (HTTP ${res.status}). Make sure link sharing is on.`);
    const text = await res.text();
    if (text.length > 2_000_000) throw new Error('That CSV is too large (2MB limit).');
    if (/^\s*<!doctype html/i.test(text)) throw new Error('That link returned a web page, not CSV. Share the sheet as "anyone with link" or paste the CSV instead.');
    return text;
  } finally { clearTimeout(timer); }
}


const LEAD_HEADER_ALIASES: Record<string,string[]> = {
 name:['name','lead name','full name','client','client name'],
 contact:['contact','phone','mobile','telephone','whatsapp','phone / whatsapp','contact number'],
 email:['email','e-mail','mail'],
 status:['status','stage','lead status','pipeline stage'],
 priority:['priority','temperature'],
 interest:['interest','inquiry','enquiry','requirement','project','property','listing'],
 notes:['notes','note','remarks','comment','description','offers','first call'],
 source:['source','lead source','channel'],
 budgetAED:['budget','budgetaed','budget aed','amount'],
 area:['area','community','location'],
 beds:['beds','bedrooms','bedroom','br'],
 nextFollowUp:['nextfollowup','next follow up','next follow-up','follow up','follow-up','followup'],
 tags:['tags','tag'], date:['date','created','createdat','created at'],
};
const normKey=(v:unknown)=>String(v??'').trim().toLowerCase().replace(/[^a-z0-9@]/g,'');
function leadRowsFromInput(body:any): Record<string,any>[] {
  if (Array.isArray(body?.leads)) return body.leads.slice(0,2000);
  if (Array.isArray(body)) return body.slice(0,2000);
  const text = typeof body?.csv==='string' ? body.csv : typeof body?.json==='string' ? body.json : '';
  if (!text.trim()) return [];
  if (text.trim().startsWith('[') || text.trim().startsWith('{')) {
    const parsed=JSON.parse(text); return leadRowsFromInput(Array.isArray(parsed)?parsed:parsed);
  }
  const rows=parseCsv(text); if(rows.length<2) return [];
  const headers=rows[0].map(h=>h.trim().toLowerCase());
  return rows.slice(1,2001).map(r=>Object.fromEntries(headers.map((h,i)=>[h,r[i]??''])));
}
function pick(row:Record<string,any>,key:string){
  for(const alias of LEAD_HEADER_ALIASES[key]||[key]) {
    for(const k of Object.keys(row)) if(k.trim().toLowerCase()===alias && String(row[k]??'').trim()) return row[k];
  }
  return undefined;
}
function mapImportedLead(row:Record<string,any>,userId:string): Lead|null {
  const name=str(pick(row,'name'),120); if(!name) return null;
  const rawStatus=String(pick(row,'status')??'').trim().toLowerCase();
  const rawPriority=String(pick(row,'priority')??'').trim().toLowerCase();
  let importedPriority: Lead['importedPriority'];
  let status: LeadStatus='new';
  if(/junk|spam/.test(rawStatus)){importedPriority='cold';status='junk';}
  else if(/drop|lost|dead/.test(rawStatus)){importedPriority='cold';status='lost';}
  else if(/hot/.test(rawStatus)||rawPriority==='hot'){importedPriority='hot';status='contacted';}
  else if(/warm/.test(rawStatus)||rawPriority==='warm'){importedPriority='warm';status='contacted';}
  else if(/cold/.test(rawStatus)||rawPriority==='cold'){importedPriority='cold';status='contacted';}
  else if((LEAD_STATUSES as string[]).includes(rawStatus.replace(' ','_'))) status=rawStatus.replace(' ','_') as LeadStatus;
  else if(rawStatus) status='contacted';
  const phone=str(pick(row,'contact'),120); const email=str(pick(row,'email'),160);
  const contact=[phone,email].filter(Boolean).join(' · ')||undefined;
  const interest=str(pick(row,'interest'),300);
  const now=new Date().toISOString();
  const followDays=importedPriority==='hot'?1:importedPriority==='cold'?7:3;
  const nextFollowUp=status==='lost'?undefined:(str(pick(row,'nextFollowUp'),40)||new Date(Date.now()+followDays*86400000).toISOString().slice(0,10));
  const notes=[str(pick(row,'notes'),1800),pick(row,'date')?`Original date: ${String(pick(row,'date')).slice(0,40)}`:undefined].filter(Boolean).join('\n')||undefined;
  const lead:Lead={id:crypto.randomUUID(),userId,name,contact,whatsapp:phone&&/\d{7,}/.test(phone)?phone:undefined,
    budgetAED:num(pick(row,'budgetAED')),area:str(pick(row,'area'),120),beds:parseBeds(pick(row,'beds')),
    interest,notes,source:str(pick(row,'source'),80)||'import',status,importedPriority,
    tags:[str(pick(row,'tags'),160),importedPriority?`imported-${importedPriority}`:undefined].filter(Boolean).join(', ')||undefined,
    nextFollowUp:status==='junk'?undefined:nextFollowUp,readAt:now,junkReason:status==='junk'?'Imported as junk/spam':undefined,junkedAt:status==='junk'?now:undefined,sourceKey:'import:'+crypto.createHash('sha256').update(normKey(contact||name)+'|'+normKey(interest)).digest('hex').slice(0,32),
    createdAt:now,updatedAt:now};
  lead.priority=importedPriority||qualifyLead(lead).priority;
  return lead;
}


/** Row matching Mark's "2026 Leads" sheet columns, plus budget/id. */
export function leadSheetRow(l: Lead): (string | number)[] {
  const email = (l.contact || '').match(/[\w.+-]+@[\w-]+\.[\w.]+/)?.[0] || '';
  const phone = l.whatsapp || (l.contact || '').replace(email, '').replace(/[·|]/g, ' ').trim();
  const status = l.status === 'junk' ? 'Junk'
    : l.priority === 'hot' ? 'Hot Lead' : l.priority === 'warm' ? 'Warm Lead' : l.priority === 'cold' ? 'Cold Lead' : l.status;
  return [
    (l.createdAt || '').slice(0, 10), l.name, phone, email, status,
    /rent|studio|bedspace|partition/i.test(l.interest || '') ? 'Rent' : 'Sale',
    l.interest || l.area || '', (l.notes || '').slice(0, 1000), '',
    (l.channels?.join('+') || l.source || ''), l.nextFollowUp || '',
    l.budgetAED || '', l.id,
  ];
}
export const LEAD_EXPORT_HEADERS = ['Date', 'Name', 'Contact', 'E-mail', 'Status', 'Inquiry', 'Interest', 'Notes', 'Offers', 'Source', 'First Call', 'Budget AED', 'EstatePulse ID'];

function sheetWebhookFor(store: CrmStore, userId: string): string | undefined {
  const s = store.settings?.[userId];
  if (s?.sheetAutoSync === false) return undefined;
  return s?.sheetWebhookUrl || process.env.GOOGLE_SHEET_WEBHOOK_URL || undefined;
}
function assertPublicHttps(url: string): URL {
  const parsed = new URL(url);
  const host = parsed.hostname.toLowerCase();
  if (parsed.protocol !== 'https:' || host === 'localhost' || host.endsWith('.local')
    || /^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|0\.)/.test(host)) {
    throw new Error('Sheet webhook must be a public https:// URL (Google Apps Script web app).');
  }
  return parsed;
}
/** Append leads to Mark's Google Sheet via his Apps Script webhook.
 * Marks sheetSyncedAt / sheetSyncError on each lead. */
export async function syncLeadsToSheet(userId: string, leadIds?: string[]): Promise<{ synced: number; failed: number; configured: boolean; error?: string }> {
  const store = load();
  const webhook = sheetWebhookFor(store, userId);
  const targets = store.leads.filter((l) => l.userId === userId && l.status !== 'junk'
    && !l.sheetSyncedAt && (!leadIds || leadIds.includes(l.id)));
  if (!webhook) return { synced: 0, failed: 0, configured: false };
  if (!targets.length) return { synced: 0, failed: 0, configured: true };
  try {
    const url = assertPublicHttps(webhook);
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 10_000);
    try {
      const res = await fetch(url, {
        method: 'POST', signal: ctrl.signal, redirect: 'follow',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ headers: LEAD_EXPORT_HEADERS, rows: targets.map(leadSheetRow) }),
      });
      if (!res.ok) throw new Error(`Sheet webhook HTTP ${res.status}`);
    } finally { clearTimeout(timer); }
    const now = new Date().toISOString();
    const fresh = load();
    for (const l of fresh.leads) if (targets.some((t) => t.id === l.id)) { l.sheetSyncedAt = now; delete l.sheetSyncError; }
    save(fresh);
    return { synced: targets.length, failed: 0, configured: true };
  } catch (e: any) {
    const fresh = load();
    for (const l of fresh.leads) if (targets.some((t) => t.id === l.id)) l.sheetSyncError = String(e.message || e).slice(0, 200);
    try { save(fresh); } catch { /* already reporting sheet failure */ }
    return { synced: 0, failed: targets.length, configured: true, error: e.message };
  }
}
export const autoSheetSync = (userId: string, leadId: string) => { try { void syncLeadsToSheet(userId, [leadId]).catch(() => {}); } catch { /* sheet sync must never lose a lead */ } };

export function registerCrmRoutes(app: express.Express) {
  const r = express.Router();
  const pub = ({ userId, ...rest }: any) => rest;
  const enrich = (l: Lead) => { const q=qualifyLead(l); return { ...pub(l), qualification: l.importedPriority ? { ...q, priority: l.importedPriority } : q }; };
  const qualFields = (b: any) => ({
    whatsapp: str(b.whatsapp, 60), timeline: str(b.timeline, 120),
    finance: str(b.finance, 60), buyerType: str(b.buyerType, 60),
    viewingIntent: str(b.viewingIntent, 120), interest: str(b.interest, 300),
  });

  // ---- Leads (Starter) ----
  r.get('/leads', requireAuth, requireSubscription(false), (req, res) => {
    const { status, q, submitted, priority } = req.query as Record<string, string>;
    const allMine = load().leads.filter((l) => l.userId === req.user!.id);
    let leads = allMine;
    if (status && LEAD_STATUSES.includes(status as LeadStatus)) leads = leads.filter((l) => l.status === status);
    else if (req.query.includeJunk !== 'true') leads = leads.filter((l) => l.status !== 'junk');
    if (q) { const s = q.toLowerCase(); leads = leads.filter((l) => [l.name, l.contact, l.area, l.notes].join(' ').toLowerCase().includes(s)); }
    if (submitted === 'true') leads = leads.filter((l) => l.submittedAt);
    if (submitted === 'false') leads = leads.filter((l) => !l.submittedAt);
    if (priority) leads = leads.filter((l) => (l.importedPriority || qualifyLead(l).priority) === priority);
    leads.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    res.json({ leads: leads.map(enrich), total: allMine.filter((l) => l.status !== 'junk').length, junkTotal: allMine.filter((l) => l.status === 'junk').length, counts: Object.fromEntries(LEAD_STATUSES.map((s) => [s, allMine.filter((l) => l.status === s).length])) });
  });

  r.post('/leads', requireAuth, requireSubscription(false), (req, res) => {
    const b = req.body ?? {};
    const name = str(b.name, 120);
    if (!name) return res.status(400).json({ error: 'Lead name is required.' });
    const now = new Date().toISOString();
    const lead: Lead = {
      id: crypto.randomUUID(), userId: req.user!.id, name,
      contact: str(b.contact, 120), budgetAED: num(b.budgetAED), area: str(b.area, 120),
      beds: parseBeds(b.beds), notes: str(b.notes, 2000), source: str(b.source, 60),
      ...qualFields(b), tags: str(b.tags,200), rating: num(b.rating), nextFollowUp: str(b.nextFollowUp,40), country: str(b.country,80),
      status: LEAD_STATUSES.includes(b.status) ? b.status : 'new',
      createdAt: now, updatedAt: now,
    };
    lead.priority = qualifyLead(lead).priority;
    const store = load(); store.leads.push(lead); save(store); autoSheetSync(req.user!.id, lead.id);
    res.status(201).json({ lead: enrich(lead) });
  });

  r.patch('/leads/:id', requireAuth, requireSubscription(false), (req, res) => {
    const store = load();
    const lead = store.leads.find((l) => l.id === req.params.id && l.userId === req.user!.id);
    if (!lead) return res.status(404).json({ error: 'Lead not found.' });
    const b = req.body ?? {};
    if (b.name !== undefined) lead.name = str(b.name, 120) ?? lead.name;
    if (b.contact !== undefined) lead.contact = str(b.contact, 120);
    if (b.budgetAED !== undefined) lead.budgetAED = num(b.budgetAED);
    if (b.area !== undefined) lead.area = str(b.area, 120);
    if (b.beds !== undefined) lead.beds = parseBeds(b.beds);
    if (b.notes !== undefined) lead.notes = str(b.notes, 2000);
    for (const k of ['whatsapp','timeline','finance','buyerType','viewingIntent','interest'] as const) {
      if (b[k] !== undefined) (lead as any)[k] = str(b[k], 300);
    }
    for (const k of ['tags','nextFollowUp','country'] as const) if (b[k] !== undefined) (lead as any)[k] = str(b[k], 200);
    if (b.rating !== undefined) lead.rating = num(b.rating);
    if (b.read !== undefined) lead.readAt = b.read ? new Date().toISOString() : undefined;
    if (b.status !== undefined) {
      if (!LEAD_STATUSES.includes(b.status)) return res.status(400).json({ error: `Status must be one of: ${LEAD_STATUSES.join(', ')}` });
      if (b.status === 'junk' && lead.status !== 'junk') {
        lead.previousStatus = lead.status; lead.junkReason = str(b.junkReason, 200) || 'Marked junk by Mark';
        lead.junkedAt = new Date().toISOString(); lead.readAt = lead.readAt || lead.junkedAt; lead.nextFollowUp = undefined;
      }
      if (b.status !== 'junk' && lead.status === 'junk') { lead.junkReason = undefined; lead.junkedAt = undefined; lead.previousStatus = undefined; }
      lead.status = b.status;
    }
    lead.priority = qualifyLead(lead).priority;
    lead.updatedAt = new Date().toISOString();
    save(store);
    res.json({ lead: enrich(lead) });
  });


  r.post('/leads/import', requireAuth, requireSubscription(false), async (req,res)=>{
    try{
      let body=req.body??{};
      if(typeof body.url==='string' && body.url.trim()) body={...body,csv:await fetchCsvUrl(body.url.trim())};
      if(typeof body.xlsxBase64==='string' && body.xlsxBase64){
        const sheet=rowsFromXlsxBase64(body.xlsxBase64);
        const headers=sheet[0].map(h=>h.trim().toLowerCase());
        body={...body,leads:sheet.slice(1).map(r=>Object.fromEntries(headers.map((h,i)=>[h,r[i]??''])))};
      }
      const raw=typeof body.csv==='string'?body.csv:typeof body.json==='string'?body.json:'';
      if(raw.length>2_000_000) return res.status(400).json({error:'Import file too large (2MB limit). Split it and import in parts.'});
      const rows=leadRowsFromInput(body);
      if(!rows.length) return res.status(400).json({error:'No lead rows found. Your file needs a header row (Name, Contact, Status, Interest, Source) plus data rows — or download the Sample file in the import box.'});
      const store=load();
      const existing=new Set(store.leads.filter(l=>l.userId===req.user!.id).map(l=>normKey(l.contact||l.name)+'|'+normKey(l.interest)));
      const seen=new Set<string>(); const fresh:Lead[]=[]; let duplicates=0, skipped=0;
      const byPriority={hot:0,warm:0,cold:0,unset:0}; const byStatus:Record<string,number>={};
      for(const row of rows){
        const lead=mapImportedLead(row,req.user!.id);
        if(!lead){skipped++;continue;}
        const key=normKey(lead.contact||lead.name)+'|'+normKey(lead.interest);
        if(existing.has(key)||seen.has(key)){duplicates++;continue;}
        seen.add(key); fresh.push(lead);
        if(lead.importedPriority) byPriority[lead.importedPriority]++; else byPriority.unset++;
        byStatus[lead.status]=(byStatus[lead.status]||0)+1;
      }
      const preview={totalRows:rows.length,ready:fresh.length,duplicates,skipped,byPriority,byStatus,
        sample:fresh.slice(0,5).map(l=>({name:l.name,status:l.status,priority:l.importedPriority||l.priority,source:l.source,interest:l.interest,nextFollowUp:l.nextFollowUp}))};
      if(body.dryRun) return res.json({dryRun:true,...preview});
      store.leads.push(...fresh); save(store);
      res.status(201).json({imported:fresh.length,...preview,total:store.leads.filter(l=>l.userId===req.user!.id).length});
    }catch(e:any){res.status(400).json({error:e.message||'Lead import failed.'});}
  });


  // ---- Notifications: REAL unread new leads (imports/junk excluded) ----
  r.get('/notifications', requireAuth, requireSubscription(false), (req, res) => {
    const mine = load().leads.filter((l) => l.userId === req.user!.id && l.status !== 'junk');
    const isImported = (l: Lead) => l.source === 'import' || (l.tags || '').includes('imported-');
    const unreadNew = mine.filter((l) => !l.readAt && !isImported(l));
    const today = new Date().toISOString().slice(0, 10);
    const overdue = mine.filter((l) => l.nextFollowUp && l.nextFollowUp < today && !['closed', 'lost'].includes(l.status));
    res.json({
      unreadNew: unreadNew.length, overdue: overdue.length,
      latest: [...unreadNew].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 10)
        .map((l) => ({ id: l.id, name: l.name, interest: l.interest, source: l.channels?.join('+') || l.source, priority: l.priority, createdAt: l.createdAt })),
    });
  });

  // ---- Excel / CSV export (2026 Leads sheet columns) ----
  const exportLeads = (req: any) => load().leads
    .filter((l) => l.userId === req.user!.id && (req.query.includeJunk === 'true' || l.status !== 'junk'))
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  r.get('/leads/export.xlsx', requireAuth, requireSubscription(false), (req, res) => {
    const rows = [LEAD_EXPORT_HEADERS, ...exportLeads(req).map(leadSheetRow)];
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="estatepulse-leads-${new Date().toISOString().slice(0, 10)}.xlsx"`);
    res.send(xlsxFromRows(rows, '2026 Leads'));
  });
  r.get('/leads/export.csv', requireAuth, requireSubscription(false), (req, res) => {
    const cell = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const csv = [LEAD_EXPORT_HEADERS, ...exportLeads(req).map(leadSheetRow)].map((r2) => r2.map(cell).join(',')).join('\r\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="estatepulse-leads-${new Date().toISOString().slice(0, 10)}.csv"`);
    res.send('﻿' + csv);
  });

  // ---- Google Sheet auto-sync settings + manual sync ----
  r.get('/settings/sheet-sync', requireAuth, requireSubscription(false), (req, res) => {
    const s = load().settings?.[req.user!.id] || {};
    const mine = load().leads.filter((l) => l.userId === req.user!.id && l.status !== 'junk');
    res.json({
      sheetWebhookUrl: s.sheetWebhookUrl || '', sheetUrl: s.sheetUrl || '',
      sheetAutoSync: s.sheetAutoSync !== false,
      configured: Boolean(s.sheetWebhookUrl || process.env.GOOGLE_SHEET_WEBHOOK_URL),
      synced: mine.filter((l) => l.sheetSyncedAt).length,
      pending: mine.filter((l) => !l.sheetSyncedAt).length,
      lastError: mine.find((l) => l.sheetSyncError)?.sheetSyncError || null,
    });
  });
  r.put('/settings/sheet-sync', requireAuth, requireSubscription(false), (req, res) => {
    const webhook = str(req.body?.sheetWebhookUrl, 500);
    if (webhook) { try { assertPublicHttps(webhook); } catch (e: any) { return res.status(400).json({ error: e.message }); } }
    const store = load(); store.settings = store.settings || {};
    store.settings[req.user!.id] = {
      ...store.settings[req.user!.id],
      sheetWebhookUrl: webhook, sheetUrl: str(req.body?.sheetUrl, 500),
      sheetAutoSync: req.body?.sheetAutoSync !== false,
    };
    save(store); res.json({ ok: true });
  });
  r.post('/leads/sheet-sync', requireAuth, requireSubscription(false), async (req, res) => {
    const result = await syncLeadsToSheet(req.user!.id);
    if (!result.configured) return res.status(400).json({ error: 'No Google Sheet webhook saved yet. Paste your Apps Script web-app URL in Pipeline sheet sync, or download the Excel file instead.', ...result });
    res.json(result);
  });

  // ---- Junk: mark / restore / auto-clean sweep ----
  const junkLead = (lead: Lead, reason: string) => {
    if (lead.status !== 'junk') lead.previousStatus = lead.status;
    lead.status = 'junk'; lead.junkReason = reason; lead.junkedAt = new Date().toISOString();
    lead.readAt = lead.readAt || lead.junkedAt; lead.nextFollowUp = undefined;
  };
  r.post('/leads/:id/junk', requireAuth, requireSubscription(false), (req, res) => {
    const store = load();
    const lead = store.leads.find((l) => l.id === req.params.id && l.userId === req.user!.id);
    if (!lead) return res.status(404).json({ error: 'Lead not found.' });
    junkLead(lead, str(req.body?.reason, 200) || 'Marked junk by Mark');
    lead.updatedAt = new Date().toISOString(); save(store);
    res.json({ lead: enrich(lead) });
  });
  r.post('/leads/:id/restore', requireAuth, requireSubscription(false), (req, res) => {
    const store = load();
    const lead = store.leads.find((l) => l.id === req.params.id && l.userId === req.user!.id);
    if (!lead) return res.status(404).json({ error: 'Lead not found.' });
    lead.status = lead.previousStatus && lead.previousStatus !== 'junk' ? lead.previousStatus : 'new';
    lead.junkReason = undefined; lead.junkedAt = undefined; lead.previousStatus = undefined;
    lead.updatedAt = new Date().toISOString(); save(store);
    res.json({ lead: enrich(lead) });
  });
  r.post('/leads/junk-sweep', requireAuth, requireSubscription(false), (req, res) => {
    const store = load();
    const mine = store.leads.filter((l) => l.userId === req.user!.id && l.status !== 'junk'
      && !['closed', 'offer', 'viewing'].includes(l.status));
    let junked = 0; const reasons: Record<string, number> = {};
    for (const lead of mine) {
      const reason = detectJunkLead(lead);
      if (reason) { junkLead(lead, reason); lead.updatedAt = new Date().toISOString(); junked++; reasons[reason] = (reasons[reason] || 0) + 1; }
    }
    const groups = new Map<string, Lead[]>();
    for (const lead of mine.filter((l) => l.status !== 'junk' && !l.budgetAED)) {
      const key = normKey(lead.contact || lead.whatsapp || lead.name);
      if (key.length >= 4) groups.set(key, [...(groups.get(key) || []), lead]);
    }
    for (const group of groups.values()) {
      if (group.length < 3) continue;
      const sorted = [...group].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
      for (const dup of sorted.slice(1)) {
        junkLead(dup, 'Repeated no-budget duplicate'); dup.updatedAt = new Date().toISOString();
        junked++; reasons['Repeated no-budget duplicate'] = (reasons['Repeated no-budget duplicate'] || 0) + 1;
      }
    }
    save(store);
    res.json({ junked, reasons, junkTotal: store.leads.filter((l) => l.userId === req.user!.id && l.status === 'junk').length });
  });

  // ---- Auto-reply template (generation only, never sends) ----
  r.get('/settings/auto-reply', requireAuth, requireSubscription(false), (req, res) => {
    const s = load().settings?.[req.user!.id] || {};
    res.json({ template: s.autoReplyTemplate || DEFAULT_AUTO_REPLY_TEMPLATE, agentName: s.agentName || 'Mark Stephen, Master Dubai Realtor', agentCode: s.agentCode || '' });
  });
  r.put('/settings/auto-reply', requireAuth, requireSubscription(false), (req, res) => {
    const store = load(); store.settings = store.settings || {};
    store.settings[req.user!.id] = {
      autoReplyTemplate: str(req.body?.template, 2000) || DEFAULT_AUTO_REPLY_TEMPLATE,
      agentName: str(req.body?.agentName, 120), agentCode: str(req.body?.agentCode, 60),
    };
    save(store); res.json(store.settings[req.user!.id]);
  });
  r.post('/leads/:id/auto-reply', requireAuth, requireSubscription(false), (req, res) => {
    const store = load();
    const lead = store.leads.find((l) => l.id === req.params.id && l.userId === req.user!.id);
    if (!lead) return res.status(404).json({ error: 'Lead not found.' });
    const template = str(req.body?.template, 2000) || store.settings?.[req.user!.id]?.autoReplyTemplate || DEFAULT_AUTO_REPLY_TEMPLATE;
    res.json({ text: buildAutoReply(lead, template), qualification: qualifyLead(lead), note: 'Template only — copy and send manually; nothing was sent.' });
  });

  // ---- Submit qualified lead to developer ----
  r.post('/leads/:id/submit-developer', requireAuth, requireSubscription(false), (req, res) => {
    const store = load();
    const lead = store.leads.find((l) => l.id === req.params.id && l.userId === req.user!.id);
    if (!lead) return res.status(404).json({ error: 'Lead not found.' });
    const developer = str(req.body?.developer, 160);
    const project = str(req.body?.project, 200) || lead.interest;
    if (!developer) return res.status(400).json({ error: 'Developer name/company is required.' });
    if (!project) return res.status(400).json({ error: 'Project is required (lead has no interest/project set).' });
    if (!lead.contact && !lead.whatsapp) return res.status(400).json({ error: 'Lead has no contact/WhatsApp — add it before submitting to a developer.' });
    const q = qualifyLead(lead);
    if (q.priority === 'cold' && req.body?.overrideCold !== true) {
      return res.status(409).json({ error: `Lead is COLD (${q.score}/100, missing: ${q.missing.join(', ')}). Qualify first, or resend with overrideCold:true to submit anyway.`, qualification: q });
    }
    const settings = store.settings?.[req.user!.id] || {};
    const agentName = str(req.body?.agentName, 120) || settings.agentName || 'Mark Stephen, Master Dubai Realtor';
    const agentCode = str(req.body?.agentCode, 60) || settings.agentCode;
    const summary = buildSubmissionSummary(lead, { developer, project, agentName, agentCode });
    lead.submittedTo = developer; lead.submittedProject = project;
    lead.submittedAt = new Date().toISOString(); lead.submissionSummary = summary;
    lead.agentName = agentName; lead.agentCode = agentCode; lead.priority = q.priority;
    if (lead.status === 'new' || lead.status === 'contacted' || lead.status === 'viewing') lead.status = 'offer';
    lead.updatedAt = lead.submittedAt;
    save(store);
    res.json({ lead: enrich(lead), summary, note: 'Recorded in CRM. Copy the summary to send to the developer — nothing was sent automatically.' });
  });

  r.delete('/leads/:id', requireAuth, requireSubscription(false), (req, res) => {
    const store = load();
    const before = store.leads.length;
    store.leads = store.leads.filter((l) => !(l.id === req.params.id && l.userId === req.user!.id));
    if (store.leads.length === before) return res.status(404).json({ error: 'Lead not found.' });
    save(store); res.json({ deleted: true });
  });

  // ---- Inventory (Pro) ----
  r.get('/inventory', requireAuth, requireSubscription(true), (req, res) => {
    const q = String(req.query.q || '').toLowerCase();
    let units = load().units.filter((u) => u.userId === req.user!.id);
    if (q) units = units.filter((u) => [u.building, u.area, u.status].join(' ').toLowerCase().includes(q));
    units.sort((a, b) => (a.priceAED ?? Infinity) - (b.priceAED ?? Infinity));
    res.json({ units: units.map(pub), total: units.length });
  });

  r.post('/inventory/import', requireAuth, requireSubscription(true), async (req, res) => {
    try {
      let csv = typeof req.body?.csv === 'string' ? req.body.csv : '';
      if (!csv && typeof req.body?.url === 'string') csv = await fetchCsvUrl(req.body.url);
      if (!csv && typeof req.body?.xlsxBase64 === 'string' && req.body.xlsxBase64) {
        csv = rowsFromXlsxBase64(req.body.xlsxBase64)
          .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
      }
      if (!csv.trim()) return res.status(400).json({ error: 'Choose a file, paste rows, or give a Google Sheets link.' });
      if (csv.length > 2_000_000) return res.status(400).json({ error: 'That file is too large (2MB of rows). Split it and import in parts.' });
      const { units, skipped } = unitsFromCsv(csv, req.user!.id);
      if (!units.length) return res.status(400).json({ error: 'No units found. Expected a header row like: Building, Area, Beds, Price, Status — or download the Sample file in the import box.' });
      if (req.body?.dryRun) {
        return res.json({ dryRun: true, ready: units.length, skipped,
          sample: units.slice(0, 5).map((u) => ({ building: u.building, area: u.area, beds: u.beds, priceAED: u.priceAED, status: u.status })) });
      }
      const store = load();
      if (req.body?.replace) store.units = store.units.filter((u) => u.userId !== req.user!.id);
      store.units.push(...units); save(store);
      res.status(201).json({ imported: units.length, skipped, total: store.units.filter((u) => u.userId === req.user!.id).length });
    } catch (err: any) {
      res.status(400).json({ error: err.message || 'Import failed.' });
    }
  });

  r.delete('/inventory/:id', requireAuth, requireSubscription(true), (req, res) => {
    const store = load();
    const before = store.units.length;
    store.units = store.units.filter((u) => !(u.id === req.params.id && u.userId === req.user!.id));
    if (store.units.length === before) return res.status(404).json({ error: 'Unit not found.' });
    save(store); res.json({ deleted: true });
  });

  r.post('/inventory/match', requireAuth, requireSubscription(true), (req, res) => {
    const store = load();
    let criteria = { budgetAED: num(req.body?.budgetAED), area: str(req.body?.area, 120), beds: parseBeds(req.body?.beds) };
    if (req.body?.leadId) {
      const lead = store.leads.find((l) => l.id === req.body.leadId && l.userId === req.user!.id);
      if (!lead) return res.status(404).json({ error: 'Lead not found.' });
      criteria = { budgetAED: lead.budgetAED, area: lead.area, beds: lead.beds };
    }
    const matches = matchUnits(store.units.filter((u) => u.userId === req.user!.id), criteria)
      .map((m: any) => ({ ...m, unit: pub(m.unit) }));
    res.json({ criteria, matches });
  });


  // ---- Public lead intake (Off-plan Concierge -> EstatePulse CRM) ----
  // Protected by LEAD_INTAKE_KEY (server-to-server only). Leads land in the
  // account named by LEAD_INTAKE_OWNER_EMAIL. Unconfigured = 503, never open.
  const intakeHits = new Map<string, number[]>();
  r.post('/public/leads', (req, res) => {
    if (Number(req.header('content-length') || 0) > 16384) return res.status(413).json({ error: 'Inquiry too large.' });
    const configured = process.env.LEAD_INTAKE_KEY || '';
    const ownerEmail = (process.env.LEAD_INTAKE_OWNER_EMAIL || '').toLowerCase();
    if (!configured || configured.length < 24 || !ownerEmail) {
      return res.status(503).json({ error: 'Lead intake is not configured on this server.' });
    }
    const given = String(req.header('x-lead-intake-key') || '');
    const a = crypto.createHash('sha256').update(given).digest();
    const b = crypto.createHash('sha256').update(configured).digest();
    if (!crypto.timingSafeEqual(a, b)) return res.status(401).json({ error: 'Invalid intake key.' });
    const ip = req.ip || 'unknown'; const nowMs = Date.now();
    const hits = (intakeHits.get(ip) || []).filter((t) => nowMs - t < 60_000);
    if (hits.length >= 20) return res.status(429).json({ error: 'Too many inquiries. Please try again shortly.' });
    hits.push(nowMs); intakeHits.set(ip, hits);
    const body = req.body ?? {};
    const name = str(body.name, 120);
    const contact = str(body.contact, 200) || [str(body.phone, 60), str(body.email, 120)].filter(Boolean).join(' · ') || undefined;
    if (!name || !contact) return res.status(400).json({ error: 'Name and a phone or email contact are required.' });
    let ownerId: string | undefined;
    try {
      const users = readJsonStore<any>('users', []);
      ownerId = (Array.isArray(users) ? users : []).find((u: any) => String(u.email).toLowerCase() === ownerEmail)?.id;
    } catch { /* owner not found below */ }
    if (!ownerId) return res.status(503).json({ error: 'Lead intake owner account not found. Sign up in EstatePulse with LEAD_INTAKE_OWNER_EMAIL first.' });
    const interest = str(body.interest, 300) || str(body.propertyTitle, 300) || str(body.propertyInterestId, 120);
    const sourceKey = 'concierge:' + crypto.createHash('sha256')
      .update(contact.toLowerCase().replace(/[^a-z0-9@.]/g, '') + '|' + (interest || '').toLowerCase()).digest('hex').slice(0, 32);
    const store = load();
    const existing = store.leads.find((l) => l.userId === ownerId && l.sourceKey === sourceKey);
    if (existing) return res.status(200).json({ ok: true, duplicate: true, leadId: existing.id });
    const now = new Date().toISOString();
    const lead: Lead = {
      id: crypto.randomUUID(), userId: ownerId, name, contact,
      budgetAED: num(body.budgetAED ?? body.budgetRangeAED), area: str(body.area, 120),
      beds: parseBeds(body.beds), interest,
      notes: [str(body.notes, 1500), str(body.message, 1500), interest ? `Interest: ${interest}` : undefined]
        .filter(Boolean).join('\n') || undefined,
      source: str(body.source, 60) || 'off-plan-concierge',
      whatsapp: str(body.whatsapp, 60), timeline: str(body.timeline, 120),
      finance: str(body.finance, 60), buyerType: str(body.buyerType, 60),
      viewingIntent: str(body.viewingIntent, 120),
      priority: 'warm',
      sourceKey, status: 'new', createdAt: now, updatedAt: now,
    };
    lead.priority = qualifyLead(lead).priority;
    const junkReason = detectJunkLead({ ...lead, message: str(body.message, 1500) });
    if (junkReason) { lead.status = 'junk'; lead.junkReason = junkReason; lead.junkedAt = now; lead.readAt = now; lead.priority = 'cold'; }
    store.leads.push(lead); save(store);
    if (!junkReason) autoSheetSync(ownerId, lead.id);
    res.status(201).json({ ok: true, duplicate: false, leadId: lead.id, priority: lead.priority, junk: Boolean(junkReason), junkReason });
  });

  // ---- Public off-plan portal enquiry (/offplan, no login) ----
  // Same Render service as EstatePulse: enquiry lands directly in the owner
  // account (LEAD_INTAKE_OWNER_EMAIL) Pipeline. Rate-limited, deduped, and
  // there is no public read endpoint — clients cannot see other enquiries.
  const portalHits = new Map<string, number[]>();
  r.post('/public/offplan-enquiry', (req, res) => { try {
    if (Number(req.header('content-length') || 0) > 16384) return res.status(413).json({ error: 'Enquiry too large.' });
    const ip = req.ip || 'unknown'; const nowMs = Date.now();
    const hits = (portalHits.get(ip) || []).filter((t) => nowMs - t < 60_000);
    if (hits.length >= 10) return res.status(429).json({ error: 'Too many enquiries. Please try again shortly.' });
    hits.push(nowMs); portalHits.set(ip, hits);
    const b = req.body ?? {};
    if (str(b.website, 200)) return res.json({ ok: true }); // honeypot
    const name = str(b.name, 120);
    const whatsapp = str(b.whatsapp, 40);
    // Social/inbox leads (Instagram DM/comment, Messenger, Marketplace,
    // WhatsApp, Gmail, Outlook) pushed by Mark's hourly lead check may only
    // have a handle/email, not a WhatsApp number yet. Whitelisted sources
    // may pass `contact` instead; portal/Vampiee enquiries still need a
    // real WhatsApp number.
    const SOCIAL_SOURCES = ['instagram', 'messenger', 'marketplace', 'whatsapp', 'gmail', 'outlook'];
    const source = SOCIAL_SOURCES.includes(str(b.source, 40) || '') ? str(b.source, 40)! : 'offplan-portal';
    const contact = whatsapp || str(b.contact, 200);
    if (!name) return res.status(400).json({ error: 'Please enter your name.' });
    if (source === 'offplan-portal' && (!whatsapp || whatsapp.replace(/\D/g, '').length < 7)) {
      return res.status(400).json({ error: 'Please enter a valid WhatsApp number with country code.' });
    }
    if (!contact) return res.status(400).json({ error: 'A contact handle, phone or email is required.' });
    if (source === 'offplan-portal') {
      // Project enquiry form requires budget, timeline, finance, buyer type,
      // viewing preference and phone — enforced server-side too, so a lead
      // always arrives pre-qualified (Hot/Warm/Cold) for Mark.
      const missing: string[] = [];
      const budgetVal = num(b.budgetAED ?? b.budget);
      if (!budgetVal || budgetVal < 1000) missing.push('budget (AED)');
      if (!str(b.bookingTimeline, 80) && !str(b.timeline, 120)) missing.push('booking timeline');
      if (!str(b.finance, 80)) missing.push('finance route');
      if (!str(b.buyerType, 60) && !str(b.purpose, 60)) missing.push('buyer type (investment / end-use)');
      if (!str(b.viewingIntent, 120) && !str(b.viewing, 120)) missing.push('viewing preference');
      if (missing.length) return res.status(400).json({
        error: `Please complete: ${missing.join(', ')}. This helps Mark shortlist correctly — no obligation.`,
        missing,
      });
    }
    const ownerEmail = (process.env.LEAD_INTAKE_OWNER_EMAIL || '').toLowerCase();
    if (!ownerEmail) return res.status(503).json({ error: 'Enquiries are not configured yet. Please contact Mark directly.' });
    let ownerId: string | undefined;
    try {
      const users = readJsonStore<any>('users', []);
      ownerId = (Array.isArray(users) ? users : []).find((u: any) => String(u.email).toLowerCase() === ownerEmail)?.id;
    } catch { /* owner not found below */ }
    if (!ownerId) return res.status(503).json({ error: 'Enquiries are not configured yet. Please contact Mark directly.' });

    const interest = str(b.project, 200) || str(b.interest, 200) || 'UAE off-plan (general)';
    const contactKey = whatsapp ? whatsapp.replace(/\D/g, '') : contact.toLowerCase().replace(/[^a-z0-9@.]/g, '');
    const sourceKey = source + ':' + crypto.createHash('sha256')
      .update(contactKey + '|' + interest.toLowerCase()).digest('hex').slice(0, 32);
    const store = load();
    // SYNC: one lead record per person across Marketplace/Instagram/
    // Messenger/WhatsApp/Gmail/Outlook/portal. Match by phone tail-9,
    // normalized email/handle, legacy sourceKey, or exact name+interest.
    const phoneTail = (v?: string) => { const d = (v || '').replace(/\D/g, ''); return d.length >= 9 ? d.slice(-9) : ''; };
    const normContact = (v?: string) => (v || '').toLowerCase().replace(/[^a-z0-9@.]/g, '');
    const normText = (v?: string) => (v || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    const inTail = phoneTail(whatsapp || contact);
    const existing = store.leads.find((l) => l.userId === ownerId && (
      l.sourceKey === sourceKey
      || (inTail && (phoneTail(l.whatsapp) === inTail || phoneTail(l.contact) === inTail))
      || (contactKey.length >= 4 && (normContact(l.contact) === contactKey || normContact(l.whatsapp) === contactKey))
      || (normText(l.name) === normText(name) && normText(l.interest) === normText(interest))
    ));
    const now = new Date().toISOString();
    const fields = {
      budgetAED: num(b.budgetAED ?? b.budget), area: str(b.area, 120), beds: parseBeds(b.beds),
      emirate: str(b.emirate, 40), downPayment: str(b.downPayment, 80),
      paymentPlan: str(b.paymentPlan, 80), handoverTimeline: str(b.handoverTimeline, 80),
      finance: str(b.finance, 80), buyerType: str(b.buyerType, 60) || str(b.purpose, 60),
      goldenVisa: str(b.goldenVisa, 40), bookingTimeline: str(b.bookingTimeline, 80),
    };
    const channels = [...new Set([...(Array.isArray(existing?.channels) ? existing!.channels : []), existing?.source, source].filter(Boolean) as string[])];
    const draft: Lead = {
      ...(existing || {} as Lead),
      id: existing?.id || crypto.randomUUID(), userId: ownerId, name: existing?.name || name,
      contact: existing?.contact || contact, whatsapp: whatsapp || existing?.whatsapp,
      interest: existing?.interest || interest, source: existing?.source || source, channels,
      timeline: fields.bookingTimeline || str(b.timeline, 120) || existing?.timeline,
      budgetAED: fields.budgetAED ?? existing?.budgetAED, area: fields.area || existing?.area,
      beds: fields.beds ?? existing?.beds, emirate: fields.emirate || existing?.emirate,
      downPayment: fields.downPayment || existing?.downPayment,
      paymentPlan: fields.paymentPlan || existing?.paymentPlan,
      handoverTimeline: fields.handoverTimeline || existing?.handoverTimeline,
      finance: fields.finance || existing?.finance, buyerType: fields.buyerType || existing?.buyerType,
      goldenVisa: fields.goldenVisa || existing?.goldenVisa,
      bookingTimeline: fields.bookingTimeline || existing?.bookingTimeline,
      viewingIntent: str(b.viewingIntent, 120) || str(b.viewing, 120) || existing?.viewingIntent,
      status: existing?.status || 'new', sourceKey: existing?.sourceKey || sourceKey,
      createdAt: existing?.createdAt || now, updatedAt: now,
    };
    const q = source === 'offplan-portal' ? qualifyOffplanLead(draft) : qualifyLead(draft);
    const rank = { cold: 0, warm: 1, hot: 2 } as const;
    draft.priority = existing?.priority && (rank[existing.priority] ?? -1) > rank[q.priority] ? existing.priority : q.priority;
    // Cross-channel auto-reply claim: same person + same interest already
    // auto-replied on ANY channel => suppress another reply.
    const autoReplied = b.autoReplied === true || b.autoReplied === 'true';
    const alreadyAutoReplied = Boolean(existing?.autoRepliedAt
      && normText(existing.autoReplyInterest || existing.interest) === normText(interest));
    if (autoReplied && !alreadyAutoReplied) {
      draft.autoRepliedAt = now; draft.autoReplyChannel = source; draft.autoReplyInterest = interest;
    }
    const followUp = new Date(Date.now() + (q.priority === 'hot' ? 0 : 86400000)).toISOString().slice(0, 10);
    draft.nextFollowUp = followUp;
    const channelNote = [
      `[${source} ${now.slice(0, 16).replace('T', ' ')}] ${interest}${str(b.message, 1000) ? ` — ${str(b.message, 1000)}` : ''}`,
      `Channels synced: ${channels.join(', ')}`,
      autoReplied ? `Auto-reply sent via ${source} (acknowledgement + qualifying questions only)` : alreadyAutoReplied ? `Auto-reply suppressed: already sent via ${existing?.autoReplyChannel || 'another channel'}` : undefined,
    ].filter(Boolean).join('\n');
    draft.notes = [
      existing?.notes,
      channelNote,
      `${source === 'offplan-portal' ? 'Off-plan portal enquiry' : `${source} lead (15-min inbox check)`} — ${interest}${fields.emirate ? ` (${fields.emirate})` : ''}`,
      `Contact: ${contact}`,
      `Qualification: ${q.priority.toUpperCase()} (${q.score}/100)`,
      `Known: ${q.known.join('; ') || '—'}`,
      `Missing: ${q.missing.join('; ') || '—'}`,
      fields.paymentPlan ? `Payment plan preference: ${fields.paymentPlan}` : undefined,
      fields.handoverTimeline ? `Handover timeline: ${fields.handoverTimeline}` : undefined,
      fields.goldenVisa ? `Golden Visa interest: ${fields.goldenVisa}` : undefined,
      str(b.message, 1000) ? `Message: ${str(b.message, 1000)}` : undefined,
    ].filter(Boolean).join('\n').slice(-6000);
    const junkReason = !existing ? detectJunkLead({ name, contact, whatsapp, budgetAED: fields.budgetAED, interest, message: str(b.message, 1000) }) : null;
    if (junkReason) {
      draft.status = 'junk'; draft.junkReason = junkReason; draft.junkedAt = now; draft.readAt = now;
      draft.priority = 'cold'; draft.nextFollowUp = undefined;
    }
    if (existing) {
      Object.assign(existing, draft, { id: existing.id, status: existing.status, createdAt: existing.createdAt });
    } else {
      store.leads.push(draft);
    }
    save(store);
    if (!junkReason && !existing) autoSheetSync(ownerId, draft.id);
    const first = name.split(/\s+/)[0];
    const questions = q.missing.slice(0, 4);
    res.status(existing ? 200 : 201).json({
      ok: true, duplicate: Boolean(existing), leadId: draft.id, channels,
      shouldAutoReply: !alreadyAutoReplied && !junkReason && draft.status !== 'junk', alreadyAutoReplied, junk: draft.status === 'junk', junkReason: draft.junkReason,
      autoReplyChannel: draft.autoReplyChannel, priority: draft.priority, score: q.score,
      acknowledgement: `Hi ${first}, thanks for your enquiry about ${interest}. I have received your details and will reply personally on WhatsApp. Price, availability, payment plan and viewing are subject to confirmation — nothing is reserved or promised until I confirm with you directly. — Mark Stephen, Master Dubai Realtor`,
      questions,
    });
  } catch (err: any) {
    console.error(`offplan-enquiry failed (${err?.code || err?.name || 'Error'}): ${err?.message || err}`);
    if (!res.headersSent) res.status(500).json({ error: 'Enquiry could not be saved. Please WhatsApp Mark directly.', code: err?.code || 'SAVE_FAILED' });
  } });

  app.use('/api', r);
}
