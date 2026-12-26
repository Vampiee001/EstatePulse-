/**
 * EstatePulse workspace: publish queue, support tickets, saved reports,
 * targets/commission trackers and per-user preferences.
 * Persisted to DATA_DIR/workspace.json (single-instance, like crm.json).
 * No portal/WhatsApp automation is faked here: publish items are copy-ready
 * packs the broker pastes into portals; WhatsApp uses wa.me deep links.
 */
import express from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { requireAuth, requireSubscription } from './accounts';
import { DATA_DIR, readJsonStore, writeJsonStore } from './storage';
import { r2Enabled, r2Put, r2Get, r2PublicUrl } from './objectstore';


interface Item { id: string; userId: string; createdAt: string; updatedAt: string; [k: string]: any }
interface Store {
  publish: Item[]; tickets: Item[]; reports: Item[];
  targets: Item[]; commissions: Item[]; equipment: Item[]; attendance: Item[]; offers: Item[]; publicAgent?: any;
  prefs: Record<string, any>;
}
const empty = (): Store => ({ publish: [], tickets: [], reports: [], targets: [], commissions: [], equipment: [], attendance: [], offers: [], prefs: {} });
function load(): Store {
  const p: any = readJsonStore('workspace', null);
  return p && typeof p === 'object' ? { ...empty(), ...p, prefs: p.prefs || {} } : empty();
}
function save(s: Store) { writeJsonStore('workspace', s); }
const str = (v: unknown, max = 1000) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : undefined);
const num = (v: unknown) => { const n = Number(v); return Number.isFinite(n) && n >= 0 ? n : undefined; };
const pub = ({ userId, ...rest }: any) => rest;
const now = () => new Date().toISOString();

const COLLECTIONS: Record<string, { fields: Record<string, 's' | 'n' | 'b'>; required?: string }> = {
  publish: { required: 'title', fields: { title: 's', channel: 's', portal: 's', status: 's', area: 's', priceAED: 'n', beds: 'n', description: 's', pack: 's', notes: 's' } },
  tickets: { required: 'subject', fields: { subject: 's', message: 's', category: 's', status: 's', priority: 's', reply: 's' } },
  reports: { required: 'name', fields: { name: 's', dataset: 's', groupBy: 's', measure: 's', from: 's', to: 's', chart: 's', pinned: 'b' } },
  targets: { required: 'label', fields: { label: 's', period: 's', targetAED: 'n', achievedAED: 'n', dealsTarget: 'n', dealsDone: 'n' } },
  commissions: { required: 'label', fields: { label: 's', client: 's', dealAED: 'n', ratePct: 'n', amountAED: 'n', status: 's', dueDate: 's' } },
  equipment: { required: 'label', fields: { label: 's', status: 's', notes: 's' } },
  attendance: { required: 'date', fields: { date: 's', status: 's', notes: 's' } },
  offers: { required: 'projectName', fields: { clientName:'s', projectId:'s', projectName:'s', developer:'s', area:'s', emirate:'s', photo:'s', photoCredit:'s', usp:'s', highlights:'s', priceAED:'n', downPct:'n', planLabel:'s', breakdown:'s', handoverLabel:'s', bedsLabel:'s', notes:'s', validUntil:'s', goldenVisa:'b' } },
};
const DEFAULTS: Record<string, any> = {
  publish: { channel: 'portals', portal: 'Bayut', status: 'pending' },
  tickets: { status: 'open', priority: 'normal', category: 'general' },
  reports: { dataset: 'leads', groupBy: 'status', measure: 'count', chart: 'bars', pinned: false },
  targets: { period: 'month', achievedAED: 0, dealsDone: 0 },
  commissions: { status: 'pending' },
  equipment: { status: 'with-me' },
  attendance: { status: 'present' },
};
function pick(coll: string, b: any) {
  const out: any = {};
  for (const [k, t] of Object.entries(COLLECTIONS[coll].fields)) {
    if (b[k] === undefined) continue;
    out[k] = t === 'n' ? num(b[k]) : t === 'b' ? Boolean(b[k]) : str(b[k], k === 'pack' || k === 'description' ? 8000 : 1000);
  }
  return out;
}

export function registerWorkspaceRoutes(app: express.Express) {
  const r = express.Router();
  const auth = [requireAuth, requireSubscription(false)] as const;

  for (const coll of Object.keys(COLLECTIONS)) {
    r.get(`/workspace/${coll}`, ...auth, (req, res) => {
      const items = load()[coll as keyof Store] as Item[];
      res.json({ items: items.filter((i) => i.userId === req.user!.id).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).map(pub) });
    });
    r.post(`/workspace/${coll}`, ...auth, (req, res) => {
      const data = pick(coll, req.body ?? {});
      const reqField = COLLECTIONS[coll].required!;
      if (!data[reqField]) return res.status(400).json({ error: `${reqField} is required.` });
      if (coll === 'publish' && !['pending', 'approved', 'rejected'].includes(data.status || 'pending'))
        return res.status(400).json({ error: 'Status must be pending, approved or rejected.' });
      if (coll === 'commissions' && data.amountAED === undefined && data.dealAED && data.ratePct)
        data.amountAED = Math.round(data.dealAED * data.ratePct / 100);
      const item: Item = { id: crypto.randomUUID(), userId: req.user!.id, ...DEFAULTS[coll], ...data, createdAt: now(), updatedAt: now() };
      const store = load(); (store[coll as keyof Store] as Item[]).push(item); save(store);
      res.status(201).json({ item: pub(item) });
    });
    r.patch(`/workspace/${coll}/:id`, ...auth, (req, res) => {
      const store = load();
      const item = (store[coll as keyof Store] as Item[]).find((i) => i.id === req.params.id && i.userId === req.user!.id);
      if (!item) return res.status(404).json({ error: 'Not found.' });
      Object.assign(item, pick(coll, req.body ?? {}), { updatedAt: now() });
      if (coll === 'commissions' && item.dealAED && item.ratePct && req.body?.amountAED === undefined)
        item.amountAED = Math.round(item.dealAED * item.ratePct / 100);
      save(store); res.json({ item: pub(item) });
    });
    r.delete(`/workspace/${coll}/:id`, ...auth, (req, res) => {
      const store = load();
      const arr = store[coll as keyof Store] as Item[];
      const next = arr.filter((i) => !(i.id === req.params.id && i.userId === req.user!.id));
      if (next.length === arr.length) return res.status(404).json({ error: 'Not found.' });
      (store as any)[coll] = next; save(store); res.json({ deleted: true });
    });
  }

  // Preferences: profile extras, look, notifications, WhatsApp/support config.
  r.get('/workspace/prefs', ...auth, (req, res) => {
    res.json({ prefs: load().prefs[req.user!.id] || {} });
  });
  r.put('/workspace/prefs', ...auth, (req, res) => {
    const b = req.body ?? {};
    const clean: any = {};
    for (const k of ['displayName', 'company', 'phone', 'whatsappNumber', 'supportEmail', 'supportWhatsapp', 'theme', 'language', 'dashboardLayout', 'agentTitle', 'agentBio', 'agentAreas', 'brokerCode', 'instagram', 'publicEmail'])
      if (b[k] !== undefined) clean[k] = str(b[k], 200) ?? '';
    if (b.notifications && typeof b.notifications === 'object') {
      clean.notifications = {};
      for (const k of ['newLeads', 'followUps', 'publish', 'support', 'emailDigest'])
        if (b.notifications[k] !== undefined) clean.notifications[k] = Boolean(b.notifications[k]);
    }
    if (b.whatsappConnected !== undefined) clean.whatsappConnected = Boolean(b.whatsappConnected);
    if (typeof b.agentPhoto === 'string' && b.agentPhoto.length < 450000 && (b.agentPhoto === '' || b.agentPhoto.startsWith('data:image/'))) clean.agentPhoto = b.agentPhoto;
    const store = load();
    store.prefs[req.user!.id] = { ...(store.prefs[req.user!.id] || {}), ...clean,
      notifications: { ...(store.prefs[req.user!.id]?.notifications || {}), ...(clean.notifications || {}) } };
    const pr = store.prefs[req.user!.id];
    store.publicAgent = { name: pr.displayName || 'Mark Stephen', title: pr.agentTitle || 'Master Dubai Realtor · Broker', company: pr.company || '', bio: pr.agentBio || '', areas: pr.agentAreas || 'Dubai · Abu Dhabi · Sharjah · Ras Al Khaimah', phone: pr.phone || '', whatsappNumber: pr.whatsappNumber || '', email: pr.publicEmail || '', instagram: pr.instagram || '@masterdubairealtor', brokerCode: pr.brokerCode || '', photo: pr.agentPhoto || '' };
    save(store); res.json({ prefs: store.prefs[req.user!.id] });
  });

  // Summary for dashboard / top bar badges.
  r.get('/workspace/summary', ...auth, (req, res) => {
    const s = load(); const uid = req.user!.id;
    const mine = (a: Item[]) => a.filter((i) => i.userId === uid);
    res.json({
      publishPending: mine(s.publish).filter((i) => i.status === 'pending').length,
      ticketsOpen: mine(s.tickets).filter((i) => i.status === 'open' || i.status === 'waiting').length,
      pinnedReports: mine(s.reports).filter((i) => i.pinned).map(pub),
      targets: mine(s.targets).map(pub),
      commissionPendingAED: mine(s.commissions).filter((i) => i.status !== 'paid').reduce((a, i) => a + (i.amountAED || 0), 0),
    });
  });

  // Public agent bio + sales offer pages (no login, read-only).

  // Listing photos: auth upload, stored on persistent disk, public unguessable URL for share pages.
  const PHOTO_DIR = path.join(DATA_DIR, 'listing-photos');
  r.post('/listing-photos', ...auth, async (req, res) => {
    const m = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(String(req.body?.dataUrl || ''));
    if (!m) return res.status(400).json({ error: 'Upload a JPG, PNG or WebP photo.' });
    const buf = Buffer.from(m[2], 'base64');
    if (!buf.length || buf.length > 5_000_000) return res.status(400).json({ error: 'Photo must be under 5MB.' });
    const ext = m[1] === 'jpeg' ? 'jpg' : m[1];
    const name = `${crypto.randomUUID()}.${ext}`;
    if (r2Enabled()) {
      try { await r2Put(`listing-photos/${name}`, buf, `image/${m[1]}`); }
      catch { return res.status(502).json({ error: 'Photo storage is unavailable right now. Please retry.' }); }
    } else {
      fs.mkdirSync(PHOTO_DIR, { recursive: true });
      fs.writeFileSync(path.join(PHOTO_DIR, name), buf, { mode: 0o644 });
    }
    res.status(201).json({ url: r2PublicUrl(`listing-photos/${name}`) || `/api/public/listing-photos/${name}` });
  });
  app.get('/api/public/listing-photos/:name', async (req, res) => {
    const name = path.basename(req.params.name);
    if (!/^[a-f0-9-]{36}\.(jpg|png|webp)$/.test(name)) return res.status(404).end();
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.type(name.endsWith('.jpg') ? 'image/jpeg' : name.endsWith('.png') ? 'image/png' : 'image/webp');
    if (r2Enabled()) {
      try { const buf = await r2Get(`listing-photos/${name}`); if (buf) return res.send(buf); } catch { /* fall through to disk */ }
    }
    const file = path.join(PHOTO_DIR, name);
    if (!fs.existsSync(file)) return res.status(404).end();
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.type(name.endsWith('.jpg') ? 'image/jpeg' : name.endsWith('.png') ? 'image/png' : 'image/webp');
    res.send(fs.readFileSync(file));
  });
  app.get('/api/public/agent', (_req, res) => {
    const a = load().publicAgent || {};
    res.json({ agent: { name: 'Mark Stephen', title: 'Master Dubai Realtor · Broker', areas: 'Dubai · Abu Dhabi · Sharjah · Ras Al Khaimah', instagram: '@masterdubairealtor', ...a } });
  });
  app.get('/api/public/offers/:id', (req, res) => {
    const offer = (load().offers || []).find((o) => o.id === req.params.id);
    if (!offer) return res.status(404).json({ error: 'Offer not found.' });
    const a = load().publicAgent || {};
    res.json({ offer: pub(offer), agent: { name: 'Mark Stephen', title: 'Master Dubai Realtor · Broker', instagram: '@masterdubairealtor', ...a } });
  });
  app.use('/api', r);
}
