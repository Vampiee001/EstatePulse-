/**
 * EstatePulse Auto-Replies manager: ready client scripts per user.
 * Scripts are acknowledgement + qualifying questions only — they never
 * quote price/availability/terms. Stored DATA_DIR/autoreplies.json.
 * Saving also syncs the default-welcome WhatsApp text into the WhatsApp
 * Connect settings (template only; its on/off switch stays as the user set it).
 */
import express from 'express';
import fs from 'fs';
import path from 'path';
import { requireAuth, requireSubscription } from './accounts';

const DATA_DIR = process.env.DATA_DIR || path.resolve(process.cwd(), 'data');
const FILE = path.join(DATA_DIR, 'autoreplies.json');

export interface AutoReplyScript {
  id: string; title: string; category: string; enabled: boolean;
  isDefaultWelcome: boolean; whatsapp: string; messenger: string; instagram: string;
}
export const DEFAULT_SCRIPTS: AutoReplyScript[] = [
  {
    "id": "welcome",
    "title": "Welcome (default)",
    "category": "Welcome",
    "enabled": true,
    "isDefaultWelcome": true,
    "whatsapp": "Hi {name}, thanks for your message. I have received it and will reply personally shortly.\n\nTo help you faster, please share:\n1) What are you looking for?\n2) Your budget\n3) Your preferred area\n4) When do you want to move / buy?\n\n\u2014 Mark, Master Dubai Realtor",
    "messenger": "Hi {name}, thanks for your message. I have received it and will reply personally shortly.\n\nTo help you faster, please share:\n1) What are you looking for?\n2) Your budget\n3) Your preferred area\n4) When do you want to move / buy?\n\u2014 Mark, Master Dubai Realtor",
    "instagram": "Hi {name}, thanks for your message. I have received it and will reply personally shortly.\nTo help you faster, please share:\n1) What are you looking for?\n2) Your budget\n3) Your preferred area\n4) When do you want to move / buy?\n\u2014 Mark, Master Dubai Realtor"
  },
  {
    "id": "offplan",
    "title": "Off-plan enquiry",
    "category": "Off-plan enquiry",
    "enabled": true,
    "isDefaultWelcome": false,
    "whatsapp": "Hi {name}, thanks for your enquiry about {project}. I have received it and will confirm the latest details for you shortly.\n\nMay I know:\n1) Your budget is {budget} \u2014 is that correct?\n2) Are you buying to live in or as an investment?\n3) How much down payment are you ready with?\n4) Which payment plan and handover timeline suit you?\n5) Are you interested in Golden Visa options?\n\n\u2014 Mark, Master Dubai Realtor",
    "messenger": "Hi {name}, thanks for your enquiry about {project}. I have received it and will confirm the latest details for you shortly.\n\nMay I know:\n1) Your budget is {budget} \u2014 is that correct?\n2) Are you buying to live in or as an investment?\n3) How much down payment are you ready with?\n4) Which payment plan and handover timeline suit you?\n5) Are you interested in Golden Visa options?\n\u2014 Mark, Master Dubai Realtor",
    "instagram": "Hi {name}, thanks for your enquiry about {project}. I have received it and will confirm the latest details for you shortly.\nMay I know:\n1) Your budget is {budget} \u2014 is that correct?\n2) Are you buying to live in or as an investment?\n3) How much down payment are you ready with?\n4) Which payment plan and handover timeline suit you?\n\u2014 Mark, Master Dubai Realtor"
  },
  {
    "id": "rent-viewing",
    "title": "Rent viewing",
    "category": "Rent viewing",
    "enabled": true,
    "isDefaultWelcome": false,
    "whatsapp": "Hi {name}, thanks for your enquiry about {project} in {area}. I will confirm the details for you shortly.\n\nTo arrange the right viewing, please share:\n1) Your budget\n2) Preferred move-in date\n3) Number of people / bedrooms needed\n4) When are you available to view?\n\n\u2014 Mark, Master Dubai Realtor",
    "messenger": "Hi {name}, thanks for your enquiry about {project} in {area}. I will confirm the details for you shortly.\n\nTo arrange the right viewing, please share:\n1) Your budget\n2) Preferred move-in date\n3) Number of people / bedrooms needed\n4) When are you available to view?\n\u2014 Mark, Master Dubai Realtor",
    "instagram": "Hi {name}, thanks for your enquiry about {project} in {area}. I will confirm the details for you shortly.\nTo arrange the right viewing, please share:\n1) Your budget\n2) Preferred move-in date\n3) Number of people / bedrooms needed\n4) When are you available to view?\n\u2014 Mark, Master Dubai Realtor"
  },
  {
    "id": "sale-buyer",
    "title": "Sale buyer",
    "category": "Sale buyer",
    "enabled": true,
    "isDefaultWelcome": false,
    "whatsapp": "Hi {name}, thanks for your enquiry about {project} in {area}. I will confirm the latest details for you shortly.\n\nMay I know:\n1) Your budget\n2) Cash or mortgage?\n3) End-user or investment?\n4) Your buying timeline\n5) When would you like to view?\n\n\u2014 Mark, Master Dubai Realtor",
    "messenger": "Hi {name}, thanks for your enquiry about {project} in {area}. I will confirm the latest details for you shortly.\n\nMay I know:\n1) Your budget\n2) Cash or mortgage?\n3) End-user or investment?\n4) Your buying timeline\n5) When would you like to view?\n\u2014 Mark, Master Dubai Realtor",
    "instagram": "Hi {name}, thanks for your enquiry about {project} in {area}. I will confirm the latest details for you shortly.\nMay I know:\n1) Your budget\n2) Cash or mortgage?\n3) End-user or investment?\n4) Your buying timeline\n\u2014 Mark, Master Dubai Realtor"
  },
  {
    "id": "golden-visa",
    "title": "Golden Visa",
    "category": "Golden Visa",
    "enabled": true,
    "isDefaultWelcome": false,
    "whatsapp": "Hi {name}, thanks for your Golden Visa enquiry. Generally, UAE Golden Visa property routes start from AED 2M+, subject to current DLD/GDRFA rules and the property/developer qualifying.\n\nTo shortlist correctly, please share:\n1) Your budget\n2) Preferred emirate / area\n3) Ready or off-plan?\n4) Cash, developer payment plan, or mortgage?\n5) Your timeline\n\nI will confirm suitable options before you decide. \u2014 Mark, Master Dubai Realtor",
    "messenger": "Hi {name}, thanks for your Golden Visa enquiry. Generally, UAE Golden Visa property routes start from AED 2M+, subject to current DLD/GDRFA rules and the property/developer qualifying.\n\nTo shortlist correctly, please share:\n1) Your budget\n2) Preferred emirate / area\n3) Ready or off-plan?\n4) Cash, developer payment plan, or mortgage?\n5) Your timeline\n\nI will confirm suitable options before you decide. \u2014 Mark, Master Dubai Realtor",
    "instagram": "Hi {name}, thanks for your Golden Visa enquiry. Generally, UAE Golden Visa property routes start from AED 2M+, subject to current DLD/GDRFA rules and the property/developer qualifying.\nTo shortlist correctly, please share:\n1) Your budget\n2) Preferred emirate / area\n3) Ready or off-plan?\n4) Cash, developer payment plan, or mortgage?\n\u2014 Mark, Master Dubai Realtor"
  },
  {
    "id": "price-question",
    "title": "Price question",
    "category": "Price question",
    "enabled": true,
    "isDefaultWelcome": false,
    "whatsapp": "Hi {name}, thanks for asking about {project}. I do not want to quote you an old price, so let me verify the latest price and availability first and come back to you.\n\nMeanwhile, may I know your budget and preferred payment plan? That helps me check the right unit type for you.\n\n\u2014 Mark, Master Dubai Realtor",
    "messenger": "Hi {name}, thanks for asking about {project}. I do not want to quote you an old price, so let me verify the latest price and availability first and come back to you.\n\nMeanwhile, may I know your budget and preferred payment plan? That helps me check the right unit type for you.\n\u2014 Mark, Master Dubai Realtor",
    "instagram": "Hi {name}, thanks for asking about {project}. I do not want to quote you an old price, so let me verify the latest price and availability first and come back to you.\nMeanwhile, may I know your budget and preferred payment plan? That helps me check the right unit type for you.\n\u2014 Mark, Master Dubai Realtor"
  },
  {
    "id": "follow-up",
    "title": "Follow-up (no reply)",
    "category": "Follow-up no reply",
    "enabled": true,
    "isDefaultWelcome": false,
    "whatsapp": "Hi {name}, just following up on {project}. Are you still looking in {area}, or has your requirement changed?\n\nIf you share your budget and timeline, I can send only matching options \u2014 no spam.\n\n\u2014 Mark, Master Dubai Realtor",
    "messenger": "Hi {name}, just following up on {project}. Are you still looking in {area}, or has your requirement changed?\n\nIf you share your budget and timeline, I can send only matching options \u2014 no spam.\n\u2014 Mark, Master Dubai Realtor",
    "instagram": "Hi {name}, just following up on {project}. Are you still looking in {area}, or has your requirement changed?\nIf you share your budget and timeline, I can send only matching options \u2014 no spam.\n\u2014 Mark, Master Dubai Realtor"
  },
  {
    "id": "viewing-confirm",
    "title": "Viewing confirm",
    "category": "Viewing confirm",
    "enabled": true,
    "isDefaultWelcome": false,
    "whatsapp": "Hi {name}, for {project}, is {viewingTime} still good for you?\n\nPlease confirm, and share the best WhatsApp number for the location pin. I will confirm the viewing from my side once I check access.\n\n\u2014 Mark, Master Dubai Realtor",
    "messenger": "Hi {name}, for {project}, is {viewingTime} still good for you?\n\nPlease confirm, and share the best WhatsApp number for the location pin. I will confirm the viewing from my side once I check access.\n\u2014 Mark, Master Dubai Realtor",
    "instagram": "Hi {name}, for {project}, is {viewingTime} still good for you?\nPlease confirm, and share the best WhatsApp number for the location pin. I will confirm the viewing from my side once I check access.\n\u2014 Mark, Master Dubai Realtor"
  },
  {
    "id": "sold-rented",
    "title": "Sold / rented alternative",
    "category": "Sold/rented alternative",
    "enabled": true,
    "isDefaultWelcome": false,
    "whatsapp": "Hi {name}, thanks for your patience. That option is no longer available, but I can check similar alternatives in {area} for you.\n\nPlease confirm:\n1) Your budget\n2) Bedrooms needed\n3) Move-in / buying timeline\n4) Must-have features\n\nI will only send options that match. \u2014 Mark, Master Dubai Realtor",
    "messenger": "Hi {name}, thanks for your patience. That option is no longer available, but I can check similar alternatives in {area} for you.\n\nPlease confirm:\n1) Your budget\n2) Bedrooms needed\n3) Move-in / buying timeline\n4) Must-have features\n\nI will only send options that match. \u2014 Mark, Master Dubai Realtor",
    "instagram": "Hi {name}, thanks for your patience. That option is no longer available, but I can check similar alternatives in {area} for you.\nPlease confirm:\n1) Your budget\n2) Bedrooms needed\n3) Move-in / buying timeline\n4) Must-have features\n\u2014 Mark, Master Dubai Realtor"
  },
  {
    "id": "thank-you",
    "title": "Thank you",
    "category": "Thank you",
    "enabled": true,
    "isDefaultWelcome": false,
    "whatsapp": "Thank you, {name}. I appreciate your time.\n\nIf you need anything else on {project} or other options in {area}, message me here and I will help you personally.\n\n\u2014 Mark, Master Dubai Realtor",
    "messenger": "Thank you, {name}. I appreciate your time.\n\nIf you need anything else on {project} or other options in {area}, message me here and I will help you personally.\n\u2014 Mark, Master Dubai Realtor",
    "instagram": "Thank you, {name}. I appreciate your time.\nIf you need anything else on {project} or other options in {area}, message me here and I will help you personally.\n\u2014 Mark, Master Dubai Realtor"
  }
];

type Store = Record<string, AutoReplyScript[]>;
function load(): Store { try { return JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch { return {}; } }
function save(s: Store) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = `${FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(s, null, 2), { mode: 0o600 });
  fs.renameSync(tmp, FILE);
}
const clean = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
function sanitize(input: unknown): AutoReplyScript[] | null {
  if (!Array.isArray(input) || input.length === 0 || input.length > 30) return null;
  const out: AutoReplyScript[] = []; const seen = new Set<string>();
  for (const raw of input) {
    const id = clean(raw?.id, 60).toLowerCase().replace(/[^a-z0-9-]/g, '-');
    const title = clean(raw?.title, 80); const category = clean(raw?.category, 60) || 'Custom';
    const whatsapp = clean(raw?.whatsapp, 2000); const messenger = clean(raw?.messenger, 2000); const instagram = clean(raw?.instagram, 2000);
    if (!id || seen.has(id) || !title || !whatsapp || !messenger || !instagram) return null;
    seen.add(id);
    out.push({ id, title, category, enabled: raw?.enabled !== false, isDefaultWelcome: Boolean(raw?.isDefaultWelcome), whatsapp, messenger, instagram });
  }
  // Exactly one default welcome: first flagged, else the welcome script, else first.
  let idx = out.findIndex((s) => s.isDefaultWelcome);
  if (idx < 0) idx = Math.max(0, out.findIndex((s) => s.id === 'welcome'));
  out.forEach((s, i) => { s.isDefaultWelcome = i === idx; });
  return out;
}
function syncWhatsAppWelcome(userId: string, scripts: AutoReplyScript[]) {
  const welcome = scripts.find((s) => s.isDefaultWelcome && s.enabled);
  if (!welcome) return;
  const dir = path.join(DATA_DIR, 'whatsapp', userId.replace(/[^a-zA-Z0-9_-]/g, ''));
  const file = path.join(dir, 'settings.json');
  let current: any = {};
  try { current = JSON.parse(fs.readFileSync(file, 'utf8')); } catch {}
  fs.mkdirSync(dir, { recursive: true });
  const tmp = `${file}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify({ autoReplyEnabled: Boolean(current.autoReplyEnabled), autoReplyTemplate: welcome.whatsapp.slice(0, 1000) }, null, 2), { mode: 0o600 });
  fs.renameSync(tmp, file);
}

export function registerAutoReplyRoutes(app: express.Express) {
  const auth = [requireAuth, requireSubscription(false)] as const;
  app.get('/api/autoreplies', ...auth, (req, res) => {
    const mine = load()[req.user!.id];
    res.json({ scripts: Array.isArray(mine) && mine.length ? mine : DEFAULT_SCRIPTS, isDefault: !mine });
  });
  app.put('/api/autoreplies', ...auth, (req, res) => {
    const scripts = sanitize(req.body?.scripts);
    if (!scripts) return res.status(400).json({ error: 'Each script needs a title and WhatsApp, Messenger and Instagram text (max 30 scripts).' });
    const store = load(); store[req.user!.id] = scripts; save(store);
    syncWhatsAppWelcome(req.user!.id, scripts);
    res.json({ scripts });
  });
  app.post('/api/autoreplies/reset', ...auth, (req, res) => {
    const store = load(); delete store[req.user!.id]; save(store);
    syncWhatsAppWelcome(req.user!.id, DEFAULT_SCRIPTS);
    res.json({ scripts: DEFAULT_SCRIPTS, isDefault: true });
  });
}
