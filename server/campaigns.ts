/**
 * EstatePulse Campaigns: Meta campaign *plans* per user.
 * Planning/tracking only — this module never publishes to Meta and never
 * spends money. Direct publishing would need Meta Marketing API access
 * (developer app, Business Manager/ad-account permission, Page/Instagram
 * assets, securely stored token, app review) plus explicit approval.
 * Stored DATA_DIR/campaigns.json, keyed by user id.
 */
import express from 'express';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { requireAuth, requireSubscription } from './accounts';

const DATA_DIR = process.env.DATA_DIR || path.resolve(process.cwd(), 'data');
const FILE = path.join(DATA_DIR, 'campaigns.json');

export type CampaignObjective = 'leads' | 'whatsapp' | 'traffic';
export type CampaignStatus = 'draft' | 'paused' | 'live';
export interface AdCopy { headline: string; primaryText: string; cta: string }
export interface Campaign {
  id: string; name: string;
  projectId: string; projectName: string;
  objective: CampaignObjective;
  audiencePreset: 'uae' | 'nri' | 'both';
  ageMin: number; ageMax: number;
  locations: string; interests: string;
  budgetPerDay: number; days: number;
  adCopies: AdCopy[];
  checklist: Record<string, boolean>;
  status: CampaignStatus;
  createdAt: string; updatedAt: string;
}

type Store = Record<string, Campaign[]>;
function load(): Store { try { return JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch { return {}; } }
function save(s: Store) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = `${FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(s, null, 2), { mode: 0o600 });
  fs.renameSync(tmp, FILE);
}
const clean = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const num = (v: unknown, min: number, max: number, fallback: number) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : fallback;
};
const CHECKLIST_KEYS = ['permit', 'authorisation', 'priceVerified', 'imageRights', 'privacy', 'housingRules'] as const;

function sanitize(raw: any, existing?: Campaign): Campaign | null {
  const name = clean(raw?.name, 120);
  const projectId = clean(raw?.projectId, 80).toLowerCase().replace(/[^a-z0-9-]/g, '-');
  const projectName = clean(raw?.projectName, 160);
  if (!name || !projectId || !projectName) return null;
  const objective: CampaignObjective = ['leads', 'whatsapp', 'traffic'].includes(raw?.objective) ? raw.objective : 'leads';
  const audiencePreset = ['uae', 'nri', 'both'].includes(raw?.audiencePreset) ? raw.audiencePreset : 'both';
  const status: CampaignStatus = ['draft', 'paused', 'live'].includes(raw?.status) ? raw.status : 'draft';
  const ageMin = num(raw?.ageMin, 18, 65, 28);
  const ageMax = Math.max(ageMin, num(raw?.ageMax, 18, 65, 55));
  const copiesRaw = Array.isArray(raw?.adCopies) ? raw.adCopies.slice(0, 5) : [];
  const adCopies: AdCopy[] = copiesRaw
    .map((c: any) => ({ headline: clean(c?.headline, 120), primaryText: clean(c?.primaryText, 600), cta: clean(c?.cta, 40) || 'Learn More' }))
    .filter((c: AdCopy) => c.headline && c.primaryText);
  if (!adCopies.length) return null;
  const checklist: Record<string, boolean> = {};
  for (const k of CHECKLIST_KEYS) checklist[k] = Boolean(raw?.checklist?.[k]);
  const now = new Date().toISOString();
  return {
    id: existing?.id || crypto.randomUUID(),
    name, projectId, projectName, objective, audiencePreset, ageMin, ageMax,
    locations: clean(raw?.locations, 300), interests: clean(raw?.interests, 400),
    budgetPerDay: num(raw?.budgetPerDay, 10, 100000, 50),
    days: num(raw?.days, 1, 90, 7),
    adCopies, checklist, status,
    createdAt: existing?.createdAt || now, updatedAt: now,
  };
}

export function registerCampaignRoutes(app: express.Express) {
  const auth = [requireAuth, requireSubscription(false)] as const;
  app.get('/api/campaigns', ...auth, (req, res) => {
    res.json({ campaigns: load()[req.user!.id] || [] });
  });
  app.post('/api/campaigns', ...auth, (req, res) => {
    const store = load();
    const mine = store[req.user!.id] || [];
    if (mine.length >= 50) return res.status(400).json({ error: 'Campaign limit reached (50). Delete an old plan first.' });
    const campaign = sanitize(req.body);
    if (!campaign) return res.status(400).json({ error: 'Campaign needs a name, a project, and at least one ad copy (headline + text).' });
    store[req.user!.id] = [campaign, ...mine];
    save(store);
    res.status(201).json({ campaign });
  });
  app.put('/api/campaigns/:id', ...auth, (req, res) => {
    const store = load();
    const mine = store[req.user!.id] || [];
    const idx = mine.findIndex((c) => c.id === req.params.id);
    if (idx < 0) return res.status(404).json({ error: 'Campaign not found.' });
    const campaign = sanitize(req.body, mine[idx]);
    if (!campaign) return res.status(400).json({ error: 'Campaign needs a name, a project, and at least one ad copy (headline + text).' });
    mine[idx] = campaign;
    store[req.user!.id] = mine;
    save(store);
    res.json({ campaign });
  });
  app.delete('/api/campaigns/:id', ...auth, (req, res) => {
    const store = load();
    const mine = store[req.user!.id] || [];
    const next = mine.filter((c) => c.id !== req.params.id);
    if (next.length === mine.length) return res.status(404).json({ error: 'Campaign not found.' });
    store[req.user!.id] = next;
    save(store);
    res.json({ ok: true });
  });
}
