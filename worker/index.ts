/**
 * EstatePulse — Cloudflare Workers (free tier) version.
 * Site/API on Workers + static assets, data in Supabase Postgres kv_store
 * (PostgREST, service key), files in R2 binding. WhatsApp Baileys QR cannot
 * run on Workers: it stays a separate local/Vampiee bridge that POSTs leads
 * to /api/public/offplan-enquiry (source:"whatsapp") and polls
 * /api/whatsapp/bridge/outbox with WHATSAPP_BRIDGE_TOKEN. API works without it.
 * No secrets in code — all via env/bindings. See CLOUDFLARE-FREE.md.
 */
import { qualifyLead, qualifyOffplanLead, detectJunkLead, buildAutoReply, buildSubmissionSummary } from '../server/leadflow';

export interface Env {
  ASSETS?: { fetch: (r: Request) => Promise<Response> };
  FILES?: R2Like;
  SUPABASE_URL?: string; SUPABASE_SERVICE_KEY?: string;
  AUTH_SECRET?: string; LEAD_INTAKE_OWNER_EMAIL?: string; LEAD_INTAKE_KEY?: string;
  GEMINI_API_KEY?: string; WHATSAPP_BRIDGE_TOKEN?: string; APP_URL?: string; RESET_BOOTSTRAP_HASH?: string;
  TELEGRAM_BOT_TOKEN?: string; TELEGRAM_WEBHOOK_SECRET?: string; TELEGRAM_ALLOWED_CHAT_IDS?: string;
  // test injection
  __kv?: Map<string, any>; __fetch?: typeof fetch;
}
interface R2Like {
  put(k: string, v: ArrayBuffer | Uint8Array, o?: any): Promise<any>;
  get(k: string): Promise<{ body: ReadableStream; httpMetadata?: any } | null>;
  delete(k: string): Promise<void>;
}

const json = (o: any, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json' } });
const str = (v: unknown, max = 300) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : undefined);
const num = (v: unknown) => { const n = Number(String(v ?? '').replace(/[^0-9.]/g, '')); return Number.isFinite(n) && n > 0 ? Math.round(n) : undefined; };
const parseBeds = (v: unknown) => { if (v === undefined || v === null || v === '') return undefined; const n = Number(String(v).replace(/[^0-9.]/g, '')); return Number.isFinite(n) ? n : undefined; };
const nowIso = () => new Date().toISOString();
const sha256hex = async (s: string) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, '0')).join('');
const b64url = (buf: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(buf as any))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const b64urlDecode = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

// ---- kv_store (Supabase PostgREST; in-memory fallback for local test only) ----
const memKv = new Map<string, any>();
// Supabase new-format secret keys (sb_secret_...) go in apikey header only;
// legacy service_role JWTs also need Authorization: Bearer.
const sbHeaders = (env: Env): Record<string, string> => env.SUPABASE_SERVICE_KEY!.startsWith('sb_')
  ? { apikey: env.SUPABASE_SERVICE_KEY! }
  : { apikey: env.SUPABASE_SERVICE_KEY!, authorization: `Bearer ${env.SUPABASE_SERVICE_KEY}` };
async function kvGet(env: Env, key: string, fallback: any) {
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_KEY) {
    const m = env.__kv || memKv; return m.has(key) ? structuredClone(m.get(key)) : fallback;
  }
  const f = env.__fetch || fetch;
  const r = await f(`${env.SUPABASE_URL}/rest/v1/kv_store?key=eq.${encodeURIComponent(key)}&select=value`, {
    headers: sbHeaders(env),
  });
  if (!r.ok) throw new Error(`kv read ${key} failed (${r.status})`);
  const rows = await r.json() as any[];
  return rows[0] ? rows[0].value : fallback;
}
async function kvSet(env: Env, key: string, value: any) {
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_KEY) { (env.__kv || memKv).set(key, structuredClone(value)); return; }
  const f = env.__fetch || fetch;
  const r = await f(`${env.SUPABASE_URL}/rest/v1/kv_store?on_conflict=key`, {
    method: 'POST',
    headers: { ...sbHeaders(env), 'content-type': 'application/json', prefer: 'resolution=merge-duplicates' },
    body: JSON.stringify({ key, value, updated_at: nowIso() }),
  });
  if (!r.ok) throw new Error(`kv write ${key} failed (${r.status})`);
}
const loadCrm = async (env: Env) => { const c: any = await kvGet(env, 'crm', { leads: [], units: [], settings: {} }); c.leads = Array.isArray(c.leads) ? c.leads : []; c.units = Array.isArray(c.units) ? c.units : []; c.settings = c.settings || {}; return c; };
const loadUsers = async (env: Env): Promise<any[]> => { const u = await kvGet(env, 'users', []); return Array.isArray(u) ? u : []; };
async function ownerId(env: Env) {
  const email = (env.LEAD_INTAKE_OWNER_EMAIL || '').toLowerCase(); if (!email) return undefined;
  return (await loadUsers(env)).find((u) => String(u.email).toLowerCase() === email)?.id;
}

// ---- auth: PBKDF2 (WebCrypto). Legacy scrypt hashes from Render cannot be
// verified on Workers; those users set a new password once (see docs). ----
async function hashPassword(pw: string) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations: 100_000, hash: 'SHA-256' }, key, 256);
  return `pbkdf2:${b64url(salt)}:${b64url(bits)}`;
}
async function verifyPassword(pw: string, stored: string) {
  if (!stored?.startsWith('pbkdf2:')) return false;
  const [, saltB64, hashB64] = stored.split(':');
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveBits']);
  const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: b64urlDecode(saltB64), iterations: 100_000, hash: 'SHA-256' }, key, 256));
  const expected = b64urlDecode(hashB64);
  return bits.length === expected.length && bits.every((b, i) => b === expected[i]);
}
async function signToken(env: Env, user: any) {
  const payload = b64url(new TextEncoder().encode(JSON.stringify({ sub: user.id, email: user.email, exp: Math.floor(Date.now() / 1000) + 30 * 86400 })));
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(env.AUTH_SECRET || 'dev-only-secret'), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return `${payload}.${b64url(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payload)))}`;
}
async function authUser(env: Env, req: Request) {
  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!token.includes('.')) return null;
  const [payload, sig] = token.split('.');
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(env.AUTH_SECRET || 'dev-only-secret'), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
  const ok = await crypto.subtle.verify('HMAC', key, b64urlDecode(sig), new TextEncoder().encode(payload)).catch(() => false);
  if (!ok) return null;
  try {
    const data = JSON.parse(new TextDecoder().decode(b64urlDecode(payload)));
    if (!data.sub || data.exp < Date.now() / 1000) return null;
    return (await loadUsers(env)).find((u) => u.id === data.sub) || null;
  } catch { return null; }
}
const pubUser = (u: any) => ({ id: u.id, email: u.email, name: u.name, role: u.role || 'broker', plan: u.plan, subscriptionStatus: u.subscriptionStatus });

// ---- password reset: hashed, single-use, 2h tokens in kv ----
// Assistant-issued reset links require RESET_BOOTSTRAP_HASH env secret
// (SHA-256 of a bootstrap code) or owner auth; no code/hash in repo.
const loadResets = async (env: Env) => { const r: any = await kvGet(env, 'password-resets', { tokens: [] }); r.tokens = Array.isArray(r.tokens) ? r.tokens : []; return r; };
async function createResetToken(env: Env, user: any) {
  const token = b64url(crypto.getRandomValues(new Uint8Array(32)));
  const store = await loadResets(env);
  const now = Date.now();
  store.tokens = store.tokens.filter((t: any) => !t.usedAt && Date.parse(t.expiresAt) > now && t.userId !== user.id);
  const rec = { id: crypto.randomUUID(), userId: user.id, email: user.email, tokenHash: await sha256hex(token), createdAt: nowIso(), expiresAt: new Date(now + 2 * 3600_000).toISOString(), usedAt: null as string | null };
  store.tokens.push(rec); await kvSet(env, 'password-resets', store);
  return { token, expiresAt: rec.expiresAt };
}
const timingSafeEq = (a: string, b: string) => a.length === b.length && [...a].every((c, i) => c === b[i]);

// ---- channel partners (referral partners) ----
export const PARTNER_DEFAULT_COMMISSION_PCT = 20;
export const PARTNER_AGREEMENT_VERSION = '2026-12-28-v2';
const loadPartners = async (env: Env) => { const s: any = await kvGet(env, 'channel-partners', { partners: [], referrals: [] }); s.partners = Array.isArray(s.partners) ? s.partners : []; s.referrals = Array.isArray(s.referrals) ? s.referrals : []; return s; };
const partnerCode = (name: string) => `${(name || 'partner').toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 12) || 'partner'}-${Math.random().toString(36).slice(2, 7)}`;
const pubPartner = (p: any) => p && ({ id: p.id, name: p.name, email: p.email, whatsapp: p.whatsapp, code: p.code, status: p.status, commissionPct: p.commissionPct, agreementAcceptedAt: p.agreementAcceptedAt, agreementVersion: p.agreementVersion, createdAt: p.createdAt });
async function createPartnerReferral(env: Env, partner: any, b: any, via: string) {
  const oid = await ownerId(env);
  if (!oid) return { error: 'Referrals are not configured yet. Please WhatsApp Mark directly.', status: 503 };
  const name = str(b.clientName || b.name, 120); const whatsapp = str(b.whatsapp, 40); const email = str(b.email, 160)?.toLowerCase();
  if (!name) return { error: 'Client name is required.', status: 400 };
  if (!whatsapp || whatsapp.replace(/\D/g, '').length < 7) return { error: 'Client WhatsApp with country code is required.', status: 400 };
  if (b.consent !== true && b.consent !== 'true') return { error: 'Client consent is required before referring.', status: 400 };
  const interest = str(b.project, 200) || str(b.interest, 200) || str(b.area, 120) || 'UAE property (partner referral)';
  const crm = await loadCrm(env);
  const tail = whatsapp.replace(/\D/g, '').slice(-9);
  const existing = crm.leads.find((l: any) => l.userId === oid && ((l.whatsapp || l.contact || '').replace(/\D/g, '').slice(-9) === tail || (email && String(l.contact || '').toLowerCase() === email)));
  const now = nowIso();
  const draft: any = {
    ...(existing || {}), id: existing?.id || crypto.randomUUID(), userId: oid,
    name: existing?.name || name, contact: existing?.contact || email || whatsapp, whatsapp,
    interest: existing?.interest || interest, area: str(b.area, 120) || existing?.area,
    budgetAED: num(b.budgetAED ?? b.budget) ?? existing?.budgetAED,
    timeline: str(b.timeline, 120) || existing?.timeline, finance: str(b.finance, 80) || existing?.finance,
    buyerType: str(b.buyerType, 60) || existing?.buyerType, viewingIntent: str(b.viewingIntent, 120) || existing?.viewingIntent,
    source: existing?.source || 'channel-partner',
    channels: [...new Set([...(existing?.channels || []), existing?.source, 'channel-partner'].filter(Boolean))],
    partnerId: existing?.partnerId || partner.id, partnerName: existing?.partnerName || partner.name, partnerCode: existing?.partnerCode || partner.code,
    status: existing?.status || 'new', createdAt: existing?.createdAt || now, updatedAt: now,
  };
  const q = qualifyLead(draft);
  draft.priority = q.priority;
  draft.notes = [existing?.notes, `[channel-partner ${now.slice(0, 16).replace('T', ' ')}] Referred by ${partner.name} (${partner.code}) via ${via}. Consent confirmed. ${interest}${str(b.notes, 1000) ? ` — ${str(b.notes, 1000)}` : ''}`, `Qualification: ${q.priority.toUpperCase()} (${q.score}/100)`, `Known: ${q.known.join('; ') || '—'}`, `Missing: ${q.missing.join('; ') || '—'}`].filter(Boolean).join('\n').slice(-6000);
  const junkReason = !existing ? detectJunkLead({ name, contact: email || whatsapp, whatsapp, budgetAED: draft.budgetAED, interest, message: str(b.notes, 1000) }) : null;
  if (junkReason) { draft.status = 'junk'; draft.junkReason = junkReason; draft.priority = 'cold'; }
  if (existing) Object.assign(existing, draft, { id: existing.id, status: existing.status, createdAt: existing.createdAt });
  else crm.leads.push(draft);
  await kvSet(env, 'crm', crm);
  const duplicate = Boolean(existing); // already in CRM: commission needs Mark confirmation
  const referral: any = {
    id: crypto.randomUUID(), partnerId: partner.id, partnerName: partner.name, partnerCode: partner.code,
    leadId: draft.id, clientName: name, whatsapp, email, interest, area: draft.area, budgetAED: draft.budgetAED,
    timeline: draft.timeline, finance: draft.finance, notes: str(b.notes, 1000), consent: true, via,
    status: junkReason ? 'junk' : duplicate ? 'duplicate' : 'new', duplicate, priority: draft.priority, score: q.score,
    commissionPct: partner.commissionPct ?? PARTNER_DEFAULT_COMMISSION_PCT, commissionAmountAED: 0, commissionStatus: 'none', secondPartnerId: null, secondPartnerName: null, splitSecondPct: 0,
    attributionExpiresAt: new Date(Date.now() + 365 * 86400000).toISOString(), createdAt: now, updatedAt: now,
  };
  const store = await loadPartners(env); store.referrals.push(referral); await kvSet(env, 'channel-partners', store);
  return { referral, leadId: draft.id, duplicate, priority: draft.priority, score: q.score };
}

// ---- lead intake (ported from server/crm.ts offplan-enquiry) ----
const hits = new Map<string, number[]>();
function rateLimited(req: Request, limit: number) {
  const ip = req.headers.get('cf-connecting-ip') || 'local';
  const recent = (hits.get(ip) || []).filter((t) => Date.now() - t < 60_000);
  if (recent.length >= limit) return true;
  recent.push(Date.now()); hits.set(ip, recent); return false;
}
async function offplanEnquiry(env: Env, req: Request) {
  if (Number(req.headers.get('content-length') || 0) > 16384) return json({ error: 'Enquiry too large.' }, 413);
  if (rateLimited(req, 10)) return json({ error: 'Too many enquiries. Please try again shortly.' }, 429);
  const b: any = await req.json().catch(() => ({}));
  if (str(b.website, 200)) return json({ ok: true });
  const name = str(b.name, 120); const whatsapp = str(b.whatsapp, 40);
  const SOCIAL = ['instagram', 'messenger', 'marketplace', 'whatsapp', 'gmail', 'outlook'];
  const source = SOCIAL.includes(str(b.source, 40) || '') ? str(b.source, 40)! : 'offplan-portal';
  const contact = whatsapp || str(b.contact, 200);
  if (!name) return json({ error: 'Please enter your name.' }, 400);
  if (source === 'offplan-portal' && (!whatsapp || whatsapp.replace(/\D/g, '').length < 7))
    return json({ error: 'Please enter a valid WhatsApp number with country code.' }, 400);
  if (!contact) return json({ error: 'A contact handle, phone or email is required.' }, 400);
  if (source === 'offplan-portal') {
    const missing: string[] = [];
    if (!num(b.budgetAED ?? b.budget) || num(b.budgetAED ?? b.budget)! < 1000) missing.push('budget (AED)');
    if (!str(b.bookingTimeline, 80) && !str(b.timeline, 120)) missing.push('booking timeline');
    if (!str(b.finance, 80)) missing.push('finance route');
    if (!str(b.buyerType, 60) && !str(b.purpose, 60)) missing.push('buyer type (investment / end-use)');
    if (!str(b.viewingIntent, 120) && !str(b.viewing, 120)) missing.push('viewing preference');
    if (missing.length) return json({ error: `Please complete: ${missing.join(', ')}. This helps Mark shortlist correctly — no obligation.`, missing }, 400);
  }
  const oid = await ownerId(env);
  if (!oid) return json({ error: 'Enquiries are not configured yet. Please contact Mark directly.' }, 503);
  const interest = str(b.project, 200) || str(b.interest, 200) || 'UAE off-plan (general)';
  const contactKey = whatsapp ? whatsapp.replace(/\D/g, '') : contact.toLowerCase().replace(/[^a-z0-9@.]/g, '');
  const sourceKey = `${source}:${(await sha256hex(`${contactKey}|${interest.toLowerCase()}`)).slice(0, 32)}`;
  const store = await loadCrm(env);
  const tail = (v?: string) => { const d = (v || '').replace(/\D/g, ''); return d.length >= 9 ? d.slice(-9) : ''; };
  const normC = (v?: string) => (v || '').toLowerCase().replace(/[^a-z0-9@.]/g, '');
  const normT = (v?: string) => (v || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const inTail = tail(whatsapp || contact);
  const existing = store.leads.find((l: any) => l.userId === oid && (
    l.sourceKey === sourceKey
    || (inTail && (tail(l.whatsapp) === inTail || tail(l.contact) === inTail))
    || (contactKey.length >= 4 && (normC(l.contact) === contactKey || normC(l.whatsapp) === contactKey))
    || (normT(l.name) === normT(name) && normT(l.interest) === normT(interest))));
  const now = nowIso();
  const fields = {
    budgetAED: num(b.budgetAED ?? b.budget), area: str(b.area, 120), beds: parseBeds(b.beds),
    emirate: str(b.emirate, 40), downPayment: str(b.downPayment, 80), paymentPlan: str(b.paymentPlan, 80),
    handoverTimeline: str(b.handoverTimeline, 80), finance: str(b.finance, 80),
    buyerType: str(b.buyerType, 60) || str(b.purpose, 60), goldenVisa: str(b.goldenVisa, 40),
    bookingTimeline: str(b.bookingTimeline, 80),
  };
  const channels = [...new Set([...(existing?.channels || []), existing?.source, source].filter(Boolean))];
  const draft: any = {
    ...(existing || {}), id: existing?.id || crypto.randomUUID(), userId: oid,
    name: existing?.name || name, contact: existing?.contact || contact,
    whatsapp: whatsapp || existing?.whatsapp, interest: existing?.interest || interest,
    source: existing?.source || source, channels,
    timeline: fields.bookingTimeline || str(b.timeline, 120) || existing?.timeline,
    budgetAED: fields.budgetAED ?? existing?.budgetAED, area: fields.area || existing?.area,
    beds: fields.beds ?? existing?.beds, emirate: fields.emirate || existing?.emirate,
    downPayment: fields.downPayment || existing?.downPayment, paymentPlan: fields.paymentPlan || existing?.paymentPlan,
    handoverTimeline: fields.handoverTimeline || existing?.handoverTimeline, finance: fields.finance || existing?.finance,
    buyerType: fields.buyerType || existing?.buyerType, goldenVisa: fields.goldenVisa || existing?.goldenVisa,
    bookingTimeline: fields.bookingTimeline || existing?.bookingTimeline,
    viewingIntent: str(b.viewingIntent, 120) || str(b.viewing, 120) || existing?.viewingIntent,
    status: existing?.status || 'new', sourceKey: existing?.sourceKey || sourceKey,
    createdAt: existing?.createdAt || now, updatedAt: now,
  };
  const q = source === 'offplan-portal' ? qualifyOffplanLead(draft) : qualifyLead(draft);
  const rank: any = { cold: 0, warm: 1, hot: 2 };
  draft.priority = existing?.priority && rank[existing.priority] > rank[q.priority] ? existing.priority : q.priority;
  const autoReplied = b.autoReplied === true || b.autoReplied === 'true';
  const alreadyAutoReplied = Boolean(existing?.autoRepliedAt && normT(existing.autoReplyInterest || existing.interest) === normT(interest));
  if (autoReplied && !alreadyAutoReplied) { draft.autoRepliedAt = now; draft.autoReplyChannel = source; draft.autoReplyInterest = interest; }
  draft.nextFollowUp = new Date(Date.now() + (q.priority === 'hot' ? 0 : 86400000)).toISOString().slice(0, 10);
  draft.notes = [existing?.notes,
    `[${source} ${now.slice(0, 16).replace('T', ' ')}] ${interest}${str(b.message, 1000) ? ` — ${str(b.message, 1000)}` : ''}`,
    `Channels synced: ${channels.join(', ')}`,
    `Qualification: ${q.priority.toUpperCase()} (${q.score}/100)`, `Known: ${q.known.join('; ') || '—'}`, `Missing: ${q.missing.join('; ') || '—'}`,
  ].filter(Boolean).join('\n').slice(-6000);
  const junkReason = !existing ? detectJunkLead({ name, contact, whatsapp, budgetAED: fields.budgetAED, interest, message: str(b.message, 1000) }) : null;
  if (junkReason) { draft.status = 'junk'; draft.junkReason = junkReason; draft.junkedAt = now; draft.readAt = now; draft.priority = 'cold'; draft.nextFollowUp = undefined; }
  if (existing) Object.assign(existing, draft, { id: existing.id, status: existing.status, createdAt: existing.createdAt });
  else store.leads.push(draft);
  await kvSet(env, 'crm', store);
  return json({
    ok: true, duplicate: Boolean(existing), leadId: draft.id, channels,
    shouldAutoReply: !alreadyAutoReplied && !junkReason && draft.status !== 'junk',
    alreadyAutoReplied, junk: draft.status === 'junk', junkReason: draft.junkReason,
    autoReplyChannel: draft.autoReplyChannel, priority: draft.priority, score: q.score,
    acknowledgement: `Hi ${name.split(/\s+/)[0]}, thanks for your enquiry about ${interest}. I have received your details and will reply personally on WhatsApp. Price, availability, payment plan and viewing are subject to confirmation — nothing is reserved or promised until I confirm with you directly. — Mark Stephen, Master Dubai Realtor`,
    questions: q.missing.slice(0, 4),
  }, existing ? 200 : 201);
}

// ---- news (RSS, kv cache) ----
const NEWS_QUERIES = ['UAE real estate business', 'Dubai off-plan property launch developer', 'UAE economy business investment', 'Dubai property market sales'];
const NEGATIVE = /\b(war|killed|kill|death|dead|attack|bomb|missile|terror|crime|murder|fraud|scam|arrest|crash|disaster|flood|fire|earthquake|bankrupt|collapse|layoff|recession|crisis|conflict|violence|shooting|stab|robbery|theft|suicide|disease|outbreak|sanction)\b/i;
const BUSINESS = /\b(real estate|property|off-plan|offplan|developer|housing|villa|apartment|investment|economy|business|market|sales|launch|project|tourism|trade|bank|finance|golden visa|residency|construction|infrastructure)\b/i;
const dubaiDay = (t = Date.now()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dubai', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(t));
async function news(env: Env, force: boolean) {
  const cache: any = await kvGet(env, 'news-cache', null);
  const today = dubaiDay();
  if (cache?.day === today && (!force || Date.now() - cache.at < 60_000)) return cache;
  const decode = (s: string) => s.replace(/<!\[CDATA\[|\]\]>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").trim();
  const tag = (xml: string, n: string) => { const m = xml.match(new RegExp(`<${n}[^>]*>([\\s\\S]*?)</${n}>`, 'i')); return m ? decode(m[1]) : ''; };
  const all: any[] = []; const seen = new Set<string>();
  await Promise.all(NEWS_QUERIES.map(async (q) => {
    try {
      const r = await (env.__fetch || fetch)(`https://news.google.com/rss/search?q=${encodeURIComponent(q + ' when:7d')}&hl=en-AE&gl=AE&ceid=AE:en`, { headers: { 'user-agent': 'EstatePulse/1.0' } });
      if (!r.ok) return; const xml = await r.text();
      for (const m of xml.matchAll(/<item>([\s\S]*?)<\/item>/g)) {
        const source = tag(m[1], 'source') || 'News';
        const title = tag(m[1], 'title').replace(new RegExp(`\\s*-\\s*${source.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*$`), '').trim();
        const link = tag(m[1], 'link');
        if (!title || !link || seen.has(title.toLowerCase()) || NEGATIVE.test(title) || !BUSINESS.test(title)) continue;
        seen.add(title.toLowerCase());
        all.push({ title, source, date: tag(m[1], 'pubDate'), link, topic: /off-plan|launch|developer|project/i.test(title) ? 'Upcoming Projects' : /golden visa|residency/i.test(title) ? 'Golden Visa' : /real estate|property|housing|villa|apartment/i.test(title) ? 'Real Estate' : 'Business' });
      }
    } catch { /* feed down */ }
  }));
  all.sort((a, b) => Date.parse(b.date || '') - Date.parse(a.date || ''));
  const fresh = all.filter((i) => Date.parse(i.date || '') >= Date.now() - 3 * 86400000);
  const items = (fresh.length >= 12 ? fresh : all).slice(0, 40);
  const next = items.length ? { at: Date.now(), day: today, items } : (cache || { at: Date.now(), day: today, items: [] });
  if (items.length) await kvSet(env, 'news-cache', next).catch(() => {});
  return next;
}

// ---- booking helpers ----
const DEFAULT_SETTINGS = { enabled: true, days: [1, 2, 3, 4, 5, 6], startTime: '10:00', endTime: '19:00', slotMins: 30, bufferMins: 15, timezone: 'Asia/Dubai' };
const dubaiMs = (date: string, time: string) => { const [y, m, d] = date.split('-').map(Number); const [hh, mm] = time.split(':').map(Number); return Date.UTC(y, m - 1, d, hh - 4, mm); };
const mins = (t: string) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
function slotsFor(store: any, uid: string, s: any, date: string) {
  if (!s.enabled || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return [];
  if (!s.days.includes(new Date(`${date}T12:00:00Z`).getUTCDay())) return [];
  const out: string[] = [];
  for (let t = mins(s.startTime); t + s.slotMins <= mins(s.endTime); t += s.slotMins) {
    const time = `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
    if (dubaiMs(date, time) <= Date.now()) continue;
    const start = dubaiMs(date, time) - s.bufferMins * 60000, end = dubaiMs(date, time) + (s.slotMins + s.bufferMins) * 60000;
    const clash = store.bookings.some((bk: any) => bk.userId === uid && (bk.status === 'pending' || bk.status === 'confirmed') && dubaiMs(bk.date, bk.time) < end && start < dubaiMs(bk.date, bk.time) + bk.durationMins * 60000);
    if (!clash) out.push(time);
  }
  return out;
}


// Vampiee guide knowledge: rent + sale/buy procedures (cash & mortgage).
// General guide only; fees/rules verify, never promise approval/price/availability.
export const VAMPIEE_GUIDE_KNOWLEDGE = `
RENTING DUBAI: documents passport/visa/Emirates ID, UAE cheque book; verify Trakheesi permit/title deed/authority; agree rent/cheques/deposit (market ~5% unfurnished, ~10% furnished, law no fixed amount), agency fee market ~5%+VAT negotiable; Unified Tenancy Contract; Ejari mandatory ~AED177.75 online/~220 trustee, renew yearly; DEWA deposit ~AED2,000 apartment/~4,000 villa; RERA index renewal caps; receipts, handover photos, maintenance, notice/eviction general only, no legal advice. Guide: /guide/renting
BUYING READY CASH: Form F MOU deposit ~10% as agreed, Contract A/B, developer e-NOC, manager cheque + source-of-funds/KYC, trustee transfer often same day when ready, DLD 4% buyer by convention, trustee AED4,000+VAT >=500k / AED2,000+VAT below, title deed.
BUYING READY MORTGAGE: pre-approval, valuation, LTV resident/non-resident/first-next property subject to bank, final offer, liability letter/settlement if seller loan, bank cheque, mortgage registration ~0.25% of loan + fees verify.
OFF-PLAN CASH: reservation/EOI, SPA, pay only project escrow, Oqood normally within 90 days, DLD 4% + admin verify, instalments, handover snagging, title deed, no second 4% if paid on Oqood.
OFF-PLAN MORTGAGE: developer plan first, construction cap ~50% LTV subject bank/Oqood/approved project, handover mortgage final balance, no promise. Golden Visa AED2M+ subject approval.
SELLING: valuation, Form A, marketing/Trakheesi permit, offers, Form F, service-charge e-NOC, liability letter if mortgaged, trustee transfer.
Always qualify budget/area/timeline/cash-or-mortgage/ready-or-off-plan, give steps, disclaimer verify fees/rules, WhatsApp Mark +971585538382. Guide: /guide/buying-selling
CHANNEL PARTNERS: referral partners join /partners, accept agreement, Mark approves, refer clients with consent or share referral link, Mark confirms price/availability/terms live, partners never quote terms or collect money. Commission adjustable: 20% of Mark net commission received is starting point, Mark can set different % per partner/per referral, closed deal only, attribution 12 months. Two partners same client: first valid normally priority, Mark final decision, can split commission e.g. 50/50, total not exceed agreed pool unless Mark approves. Agreement /partners/agreement.`;
export function vampieeGuideReply(message: string): string | null {
  const m = message.toLowerCase();
  const ask = '\nTell me your budget, area and timeline (cash or mortgage?) and Mark will confirm live options on WhatsApp +971585538382. Fees/rules: verify current amounts before signing.';
  if (/\b(channel partner|referral partner|partner login|refer (a )?client|referral commission|earn commission)\b/.test(m))
    return `Channel Partners: refer clients to Mark Stephen, Master Dubai Realtor, and earn commission.\n1) Join at /partners, accept the agreement, Mark approves your account.\n2) Refer a client with their consent (name, WhatsApp, budget, area/project, timeline, cash or mortgage) or share your referral link.\n3) Mark qualifies, shows options, negotiates and submits to the developer; Mark confirms price/availability/terms live.\n4) Commission is adjustable: ${PARTNER_DEFAULT_COMMISSION_PCT}% of Mark's net commission actually received is the starting point, and Mark can agree a different % per partner or per referral. Paid only after the deal closes and Mark is paid. Attribution 12 months. If two partners refer the same client, Mark can split the commission between them (e.g. 50/50).\nAgreement: /partners/agreement · Join: /partners · WhatsApp +971585538382`; 
  if (/\b(rent|renting|tenant|ejari|tenancy|landlord|cheques?)\b/.test(m) && !/\b(buy|sell|mortgage|off.?plan)\b/.test(m))
    return `Renting in Dubai, step by step:\n1) Documents: passport, visa, Emirates ID, UAE cheque book.\n2) Verify Trakheesi permit, title deed and who can sign.\n3) Agree rent, cheques, deposit (market ~5% unfurnished / ~10% furnished) and agency fee (~5% + VAT, negotiable).\n4) Sign Unified Tenancy Contract, then register Ejari (mandatory, ~AED 177.75 online / ~220 trustee, renew yearly).\n5) DEWA deposit ~AED 2,000 apartment / ~4,000 villa, handover photos + receipts.\nRenewal increases are capped by the RERA index. Full guide: /guide/renting${ask}`;
  if (/\b(mortgage|loan|bank finance|pre.?approval|ltv)\b/.test(m))
    return `Mortgage routes:\nReady property: pre-approval first, then Form F, bank valuation, final offer; if seller has a loan, liability letter + settlement, then trustee transfer and mortgage registration (~0.25% of loan + fees, verify). LTV depends on residency/property/bank — subject to approval, never promised.\nOff-plan: developer payment plan during construction first; construction mortgage generally capped ~50% LTV with approved project/Oqood/bank approval, then handover mortgage for the balance.\nFull guide: /guide/buying-selling${ask}`;
  if (/\b(cash|manager cheque|full payment)\b/.test(m))
    return `Cash routes:\nReady: Form F (MOU, deposit ~10% as agreed), Contract A/B, developer e-NOC, manager cheque + source-of-funds/KYC if asked, trustee transfer (often same day when ready), DLD 4% (buyer by convention), trustee AED 4,000+VAT at AED 500k+ / AED 2,000+VAT below, title deed issued.\nOff-plan cash: reservation, SPA, pay only to project escrow, Oqood normally within 90 days, DLD 4% + admin (verify), instalments, handover snagging, title deed — no second 4% if paid on Oqood.\nFull guide: /guide/buying-selling${ask}`;
  if (/\b(sell|selling|sale procedure|form a|form f|noc|transfer|buy|buying|purchase|off.?plan procedure|oqood|spa)\b/.test(m))
    return `Buying/selling in Dubai:\nReady buy: Form F deposit ~10%, Contract A/B, e-NOC, trustee transfer, DLD 4%, title deed. Cash = manager cheque/KYC; mortgage = pre-approval, valuation, final offer, liability letter if seller loan, mortgage registration ~0.25% loan + fees.\nOff-plan: reservation, SPA, escrow payments only, Oqood within ~90 days, DLD 4%, instalments, handover snagging/title deed. Mortgage during construction ~50% LTV cap subject to bank/Oqood.\nSelling: valuation, Form A, marketing permit, offers, Form F, e-NOC, trustee transfer.\nGolden Visa AED 2M+ subject to approval. Full guide: /guide/buying-selling${ask}`;
  return null;
}


// ---- Vampiee Property Bot (Telegram webhook, free, rule-based) ----
export function parsePropertyText(text: string) {
  const t = String(text || '');
  const portal = /propertyfinder\.ae/i.test(t) ? 'Property Finder' : /bayut\.com/i.test(t) ? 'Bayut' : /dubizzle\.com/i.test(t) ? 'Dubizzle' : undefined;
  const url = t.match(/https?:\/\/[^\s]+/)?.[0];
  const priceM = t.match(/(?:AED|د\.إ)\s*([\d,]+(?:\.\d+)?)\s*(M|million|K)?/i) || t.match(/([\d,]+(?:\.\d+)?)\s*(M|million)\b/i);
  let priceAED: number | undefined;
  if (priceM) { priceAED = Math.round(parseFloat(priceM[1].replace(/,/g,'')) * (/^m/i.test(priceM[2]||'') ? 1e6 : /^k$/i.test(priceM[2]||'') ? 1e3 : 1)); }
  const bedsM = t.match(/(\d+)\s*(?:BR|bed(?:room)?s?)\b/i); const studio = /\bstudio\b/i.test(t);
  const areas = ['JVC','JLT','Marina','Downtown','Business Bay','Arjan','Meydan','Al Furjan','Dubai South','Palm Jebel Ali','Palm Jumeirah','Jebel Ali','Aljada','Masaar','Sharjah','Abu Dhabi','Ras Al Khaimah','DLRC','Majan','Academic City','Warsan','The Greens','Jumeirah','Al Barsha','Sports City','Motor City','Remraam','Mudon','Damac Hills','Arabian Ranches'];
  const area = areas.find(a => new RegExp(a.replace(/ /g,'\\s+'),'i').test(t));
  const phone = t.match(/(?:\+971|00971|0)?5\d[\s-]?\d{3}[\s-]?\d{4}/)?.[0]?.replace(/[\s-]/g,'');
  const type = /villa/i.test(t)?'Villa':/townhouse/i.test(t)?'Townhouse':/office/i.test(t)?'Office':/retail/i.test(t)?'Retail':studio?'Studio':'Apartment';
  const title = (t.split('\n').map(x=>x.trim()).find(x=>x.length>8 && !x.startsWith('http')) || `${type}${area?' in '+area:''}`).slice(0,120);
  return { portal, sourceUrl: url, priceAED, bedrooms: studio?0:(bedsM?Number(bedsM[1]):undefined), area, contactPhone: phone, propertyType: type, title };
}
async function telegramReply(env: Env, chatId: any, text: string, replyMarkup?: any) {
  if (!env.TELEGRAM_BOT_TOKEN || !chatId) return false;
  const f = env.__fetch || fetch;
  const r = await f(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, { method:'POST', headers:{'content-type':'application/json'}, body: JSON.stringify({ chat_id: chatId, text, ...(replyMarkup ? { reply_markup: replyMarkup } : {}) }) }).catch(()=>null);
  return Boolean(r?.ok);
}
async function telegramAnswerCallback(env: Env, callbackId: any) {
  if (!env.TELEGRAM_BOT_TOKEN || !callbackId) return;
  const f = env.__fetch || fetch;
  await f(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/answerCallbackQuery`, { method:'POST', headers:{'content-type':'application/json'}, body: JSON.stringify({ callback_query_id: callbackId }) }).catch(()=>null);
}
const tgAed = (n: any) => n ? 'AED ' + Number(n).toLocaleString('en-US') : 'Price to verify';
function ownerDetailsText(u: any) {
  const lines = [
    `🏢 ${u.building || u.title || 'Unit'}`,
    u.area ? `📍 ${u.area}` : '',
    `🛏️ ${u.beds === 0 ? 'Studio' : u.beds ? u.beds + ' BR' : 'Beds?'}${u.sizeSqft ? ` · ${Number(u.sizeSqft).toLocaleString('en-US')} sq ft` : ''}${u.view ? ` · ${u.view}` : ''}`,
    `💰 ${tgAed(u.priceAED)}${u.rentPerYearAED ? '/year rent' : ''}`,
    u.constructionStatus ? `🏗️ ${u.constructionStatus}${u.paymentStatus ? ` · ${u.paymentStatus}` : ''}${u.handover ? ` · Handover ${u.handover}` : ''}` : '',
    '',
    '👤 Owner / seller contact:',
    u.contact ? `📞 ${u.contactName || 'Owner'}: ${u.contact}` : '📞 Contact to verify',
    u.contact2 ? `📞 ${u.contact2Name || 'Second contact'}: ${u.contact2}` : '',
    u.commissionNote ? `🤝 ${u.commissionNote}` : '',
    u.presentationUrl ? `📁 Presentation: ${u.presentationUrl}` : '',
    u.sourceUrl ? `🔗 Listing post: ${u.sourceUrl}` : '',
    '',
    '⚠️ Verify price + availability live with the owner before quoting a client.',
  ];
  return lines.filter((l, i) => l || (i > 0 && lines[i - 1])).join('\n');
}
function unitsKeyboard(units: any[]) {
  return { inline_keyboard: [
    ...units.slice(0, 10).map((u: any) => [{ text: `🏢 ${String(u.building || u.title || 'Unit').slice(0, 42)} · ${tgAed(u.priceAED)}`, callback_data: `unit:${u.id}` }]),
    [{ text: '👤 Owners', callback_data: 'owners' }, { text: '🔄 Latest units', callback_data: 'units' }],
  ] };
}
async function telegramUnitsReply(env: Env, chatId: any, query = '') {
  const crm = await loadCrm(env);
  let units = crm.units.filter((u: any) => u.sourceChannel || u.source === 'telegram');
  if (query) { const q = query.toLowerCase(); units = units.filter((u: any) => JSON.stringify(u).toLowerCase().includes(q)); }
  units = units.sort((a: any, b: any) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
  if (!units.length) {
    const reply = query ? `No saved unit matching “${query}” yet. Tap Latest units, or send me the property text/link and I will save it.` : 'No owner units saved yet — sync runs every 15 minutes. Send /units again shortly.';
    await telegramReply(env, chatId, reply, unitsKeyboard([])); return reply;
  }
  const reply = `🧛 Owner units in your CRM (${units.length}) — tap a unit, I will tell you the owner details:`;
  await telegramReply(env, chatId, reply, unitsKeyboard(units)); return reply;
}
const TELEGRAM_WEBHOOK_URL = 'https://estatepulse.vampiee001.workers.dev/api/telegram/webhook';
async function telegramSetWebhook(env: Env, req: Request) {
  if (req.method !== 'POST') return json({ error: 'POST only.' }, 405);
  if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_WEBHOOK_SECRET) return json({ ok: false, error: 'Telegram token/secret not configured in Cloudflare env.' }, 503);
  const f = env.__fetch || fetch;
  const api = async (method: string, payload?: any) => {
    const r = await f(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/${method}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload || {}) }).catch(() => null);
    const j: any = r ? await r.json().catch(() => null) : null;
    return { httpOk: Boolean(r?.ok), ok: Boolean(j?.ok), description: j?.description ? String(j.description).slice(0, 300) : undefined, result: j?.result };
  };
  // Fixed destination only, idempotent: always points Telegram at our own webhook with the env secret.
  const set = await api('setWebhook', { url: TELEGRAM_WEBHOOK_URL, secret_token: env.TELEGRAM_WEBHOOK_SECRET, allowed_updates: ['message', 'edited_message', 'channel_post', 'callback_query'] });
  const info = await api('getWebhookInfo');
  const w: any = info.result || {};
  return json({
    ok: set.ok,
    description: set.description,
    webhook: {
      url: w.url || undefined,
      pending_update_count: typeof w.pending_update_count === 'number' ? w.pending_update_count : undefined,
      last_error_date: w.last_error_date || undefined,
      last_error_message: w.last_error_message ? String(w.last_error_message).slice(0, 300) : undefined,
      has_custom_certificate: Boolean(w.has_custom_certificate),
    },
  }, set.ok ? 200 : 502);
}
async function telegramWebhook(env: Env, req: Request) {
  if (req.method === 'GET') return json({ ok:true, bot:'Vampiee Property Bot', configured: Boolean(env.TELEGRAM_BOT_TOKEN), webhookSecretSet: Boolean(env.TELEGRAM_WEBHOOK_SECRET), usage:'POST Telegram updates with X-Telegram-Bot-Api-Secret-Token header' });
  const secret = req.headers.get('x-telegram-bot-api-secret-token') || '';
  if (!env.TELEGRAM_WEBHOOK_SECRET || secret !== env.TELEGRAM_WEBHOOK_SECRET) return json({ error:'Invalid webhook secret.' }, 401);
  const u: any = await req.json().catch(()=>({}));
  if (u.callback_query) {
    const cb = u.callback_query; const cbChatId = cb.message?.chat?.id; const data = String(cb.data || '');
    await telegramAnswerCallback(env, cb.id);
    if (data === 'units') { const reply = await telegramUnitsReply(env, cbChatId); return json({ ok: true, reply }); }
    if (data === 'owners') {
      const reply = '👤 Owner contacts\n\nDirect OWNER units (@directunitsale):\n📞 Ivan: +971544049344\n📞 Alex: +79636963644\n🤝 Channel says seller pays commission — verify per unit.\n\nDXBHunt investor: @expat2407\n\nTap a unit below for its owner details.';
      await telegramReply(env, cbChatId, reply, unitsKeyboard((await loadCrm(env)).units.filter((x: any) => x.sourceChannel))); return json({ ok: true, reply });
    }
    if (data.startsWith('unit:')) {
      const crm = await loadCrm(env); const unit = crm.units.find((x: any) => x.id === data.slice(5));
      const reply = unit ? ownerDetailsText(unit) : 'That unit is no longer in the CRM. Tap Latest units.';
      await telegramReply(env, cbChatId, reply, unitsKeyboard(crm.units.filter((x: any) => x.sourceChannel))); return json({ ok: true, reply, unitId: unit?.id });
    }
    return json({ ok: true, ignored: 'callback' });
  }
  const msg = u.message || u.edited_message || u.channel_post || {};
  const chatId = msg.chat?.id; const text = String(msg.text || msg.caption || '').trim();
  if (msg.chat?.type === 'channel') {
    const username = String(msg.chat.username || '');
    if (/^directunitsale$/i.test(username) && text) {
      const parsed = parseOwnerUnitPost({ channel: 'directunitsale', postId: Number(msg.message_id || 0), url: `https://t.me/directunitsale/${msg.message_id || ''}`, text, links: [] });
      if (parsed.priceAED) return json({ ok: true, channelSync: await upsertCrmUnits(env, [parsed]) });
    }
    return json({ ok: true, ignored: 'channel post' });
  }
  const allowed = (env.TELEGRAM_ALLOWED_CHAT_IDS||'').split(',').map(x=>x.trim()).filter(Boolean);
  if (allowed.length && !allowed.includes(String(chatId))) return json({ ok:true, ignored:'chat not allowed' });
  if (/^\/(start|help)\b/i.test(text)) {
    const reply = '🧛 Vampiee Property Bot\n\n🏢 Tap Owner units — tap any unit and I tell you the owner details (name, phone, commission note, presentation).\n🔎 Or type a building/area name, e.g. Act One, JVC, Palm.\n➕ Send a property link/text with price and I save it to your EstatePulse CRM.';
    await telegramReply(env, chatId, reply, { inline_keyboard: [[{ text: '🏢 Owner units', callback_data: 'units' }, { text: '👤 Owners', callback_data: 'owners' }]] });
    return json({ ok:true, reply });
  }
  if (/^\/units\b/i.test(text)) { const reply = await telegramUnitsReply(env, chatId, text.replace(/^\/units\s*/i, '')); return json({ ok:true, reply }); }
  if (/^\/owners\b/i.test(text)) {
    const reply = '👤 Owner contacts\n\nDirect OWNER units (@directunitsale):\n📞 Ivan: +971544049344\n📞 Alex: +79636963644\n🤝 Channel says seller pays commission — verify per unit.\n\nDXBHunt investor: @expat2407';
    await telegramReply(env, chatId, reply, unitsKeyboard((await loadCrm(env)).units.filter((x: any) => x.sourceChannel))); return json({ ok:true, reply });
  }
  if (text.length < 3) { const reply='Tap Owner units, type a building name, or send a property link/details with price.'; await telegramReply(env, chatId, reply, unitsKeyboard([])); return json({ ok:true, reply }); }
  const parsed = parsePropertyText(text);
  if (!parsed.priceAED && !parsed.sourceUrl) { const reply = await telegramUnitsReply(env, chatId, text); return json({ ok:true, search: text, reply }); }
  const oid = await ownerId(env);
  const crm = await loadCrm(env);
  const hash = await sha256hex((parsed.sourceUrl||'') + '|' + text.slice(0,500));
  let unit = crm.units.find((x:any)=>x.sourceHash===hash);
  const duplicate = Boolean(unit);
  if (!unit) {
    unit = { id: crypto.randomUUID(), userId: oid, source:'telegram', sourceHash: hash, ...parsed, building: parsed.title, price: parsed.priceAED, beds: parsed.bedrooms, sizeSqft: tgMoney(text.match(/([\d,]+)\s*(?:sq\s*ft|sqft)/i)?.[1]), location: parsed.area, contact: parsed.contactPhone, notes: text.slice(0,2000), status:'Available', createdAt: nowIso(), updatedAt: nowIso() };
    crm.units.unshift(unit); await kvSet(env, 'crm', crm);
  }
  const reply = `${duplicate?'♻️ Already saved':'✅ Saved to EstatePulse inventory'}\n🏢 ${unit.title}\n📍 ${unit.area||'Area?'}\n💰 ${unit.priceAED?'AED '+unit.priceAED.toLocaleString():'Price?'}\n🛏️ ${unit.bedrooms===0?'Studio':unit.bedrooms?unit.bedrooms+' BR':'Beds?'} ${unit.propertyType||''}${unit.contactPhone?'\n📞 '+unit.contactPhone:''}`;
  const sent = await telegramReply(env, chatId, reply);
  return json({ ok:true, duplicate, unitId: unit.id, parsed, reply, replySent: sent });
}


// ---- Telegram channels -> CRM sync (free, every 15 min via Cron Trigger) ----
// 1) @directunitsale "Direct OWNER'S units": owner units -> CRM Inventory.
//    Reposts of the same unit update price/details, never duplicate.
// 2) @DXBHunt "Dubai Property Investor": buyer requirements -> one CRM lead
//    (@expat2407), availability posts -> Inventory, insights -> Vampiee
//    knowledge store (kv 'telegram-insights'). No messages are sent to
//    either channel; prices/availability must be verified live before use.
const TG_CHANNELS = [
  { username: 'directunitsale', kind: 'owner-units' },
  { username: 'DXBHunt', kind: 'investor' },
] as const;
const decodeHtml = (s: string) => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&nbsp;/g, ' ');
const htmlToText = (h: string) => decodeHtml(h.replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '')).replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
export interface TgPost { channel: string; postId: number; url: string; text: string; imageUrl?: string; datetime?: string; links: string[] }
export function parseTelegramChannelHtml(html: string, channel: string): TgPost[] {
  const posts: TgPost[] = [];
  const re = new RegExp(`data-post="${channel}/(\\d+)"`, 'gi');
  const marks: { id: number; at: number }[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) marks.push({ id: Number(m[1]), at: m.index });
  for (let i = 0; i < marks.length; i++) {
    const block = html.slice(marks[i].at, i + 1 < marks.length ? marks[i + 1].at : undefined);
    const textM = block.match(/class="tgme_widget_message_text[^"]*"[^>]*>([\s\S]*?)<\/div>(?:<\/div>|<div class="media_not_supported)/);
    if (!textM) continue;
    const text = htmlToText(textM[1]);
    if (text.length < 20) continue;
    const img = block.match(/tgme_widget_message_photo_wrap[^>]*background-image:url\('([^']+)'\)/)?.[1];
    const dt = block.match(/<time datetime="([^"]+)"/)?.[1];
    const links = [...textM[1].matchAll(/href="(https?:\/\/[^"]+)"/g)].map((x) => decodeHtml(x[1]));
    posts.push({ channel, postId: marks[i].id, url: `https://t.me/${channel}/${marks[i].id}`, text, imageUrl: img, datetime: dt, links });
  }
  return posts;
}
const tgField = (text: string, label: string) => text.match(new RegExp(`•\\s*${label}:\\s*([^\\n]+)`, 'i'))?.[1]?.trim();
const tgMoney = (s?: string) => { const n = Number(String(s || '').replace(/[^0-9.]/g, '')); return n > 0 ? Math.round(n) : undefined; };
export function parseOwnerUnitPost(p: TgPost) {
  const lines = p.text.split('\n').map((x) => x.trim()).filter(Boolean);
  const title = (lines.find((l) => /,/.test(l) && !/^(🔥|💎|reveal|presentation|full property|for more|find more|wa\b)/i.test(l)) || lines[0] || 'Owner unit').slice(0, 140);
  const priceMatches = [...p.text.matchAll(/(?:New\s*)?Price:\s*AED\s*([\d,]+)/gi)];
  const priceAED = priceMatches.length ? tgMoney(priceMatches[priceMatches.length - 1][1]) : undefined;
  const unitType = tgField(p.text, 'Unit type');
  const sizeSqft = tgMoney(tgField(p.text, 'Size'));
  const series = tgField(p.text, 'Series');
  const beds = /studio/i.test(unitType || '') ? 0 : Number(unitType?.match(/(\d+)-bedroom/i)?.[1] ?? NaN);
  const fingerprint = [title, unitType || '', sizeSqft || '', series || ''].join('|').toLowerCase().replace(/[^a-z0-9|]+/g, ' ').trim();
  return {
    title, building: title, area: tgField(p.text, 'Area'), unitType,
    beds: Number.isFinite(beds) ? beds : undefined, bedrooms: Number.isFinite(beds) ? beds : undefined,
    sizeSqft, view: tgField(p.text, 'View'), floor: tgField(p.text, 'Floor'), series,
    constructionStatus: tgField(p.text, 'Construction status'), paymentStatus: tgField(p.text, 'Payment status'),
    handover: tgField(p.text, 'Handover'), furnishing: tgField(p.text, 'Furnishing'), occupancy: tgField(p.text, 'Occupancy'),
    priceAED, price: priceAED, status: 'Available',
    source: 'telegram-channel', sourceChannel: p.channel, sourcePostId: p.postId, sourceUrl: p.url,
    sourceFingerprint: fingerprint, imageUrl: p.imageUrl, postedAt: p.datetime,
    presentationUrl: p.links.find((l) => /drive\.google\.com/.test(l)),
    contact: '+971544049344', contactName: 'Ivan (Direct Owner units)', contact2: '+79636963644', contact2Name: 'Alex',
    commissionNote: 'Channel says seller pays commission — verify with Ivan/Alex before quoting.',
    notes: p.text.slice(0, 2000),
  };
}
async function upsertCrmUnits(env: Env, parsedList: any[]) {
  const oid = await ownerId(env); const crm = await loadCrm(env);
  let added = 0, updated = 0, unchanged = 0;
  for (const parsed of parsedList) {
    const existing = crm.units.find((u: any) => u.sourceFingerprint && u.sourceFingerprint === parsed.sourceFingerprint)
      || crm.units.find((u: any) => u.sourceChannel === parsed.sourceChannel && u.sourcePostId === parsed.sourcePostId);
    if (!existing) {
      crm.units.unshift({ id: crypto.randomUUID(), userId: oid, ...parsed, priceHistory: parsed.priceAED ? [{ priceAED: parsed.priceAED, at: nowIso(), postId: parsed.sourcePostId }] : [], createdAt: nowIso(), updatedAt: nowIso() });
      added++;
    } else if (existing.priceAED !== parsed.priceAED || existing.sourcePostId !== parsed.sourcePostId) {
      const history = Array.isArray(existing.priceHistory) ? existing.priceHistory : [];
      if (parsed.priceAED && existing.priceAED !== parsed.priceAED) history.push({ priceAED: parsed.priceAED, at: nowIso(), postId: parsed.sourcePostId });
      Object.assign(existing, parsed, { id: existing.id, userId: existing.userId, createdAt: existing.createdAt, priceHistory: history, updatedAt: nowIso() });
      updated++;
    } else unchanged++;
  }
  if (added || updated) await kvSet(env, 'crm', crm);
  return { added, updated, unchanged, totalUnits: crm.units.length };
}
async function syncInvestorChannel(env: Env, posts: TgPost[]) {
  const oid = await ownerId(env); const crm = await loadCrm(env);
  const insights: any[] = await kvGet(env, 'telegram-insights', []);
  let insightsAdded = 0, requirements = 0, unitsAdded = 0;
  const reqPosts = posts.filter((p) => /looking for units|actively looking for|target locations/i.test(p.text));
  if (reqPosts.length) {
    const notes = reqPosts.map((p) => `[${p.url}] ${p.text}`).join('\n---\n').slice(0, 4000);
    let lead = crm.leads.find((l: any) => l.source === 'telegram-channel' && l.contact === '@expat2407');
    if (!lead) {
      lead = { id: crypto.randomUUID(), userId: oid, name: 'DXBHunt investor (@expat2407)', contact: '@expat2407', interest: 'Distress / below-market secondary units (20%+ below last resale)', area: 'JLT, Marina, Al Furjan, Greens, Arjan, JVT, Sports City, Jumeirah Garden City', source: 'telegram-channel', status: 'new', priority: 'warm', buyerType: 'investor', notes, nextFollowUp: dubaiDay(), createdAt: nowIso(), updatedAt: nowIso() };
      crm.leads.unshift(lead); requirements = 1;
    } else if (lead.notes !== notes) { lead.notes = notes; lead.updatedAt = nowIso(); requirements = 1; }
  }
  const avail = posts.filter((p) => /new availability|rental options|for rent|for sale/i.test(p.text) && /AED/i.test(p.text));
  if (avail.length) {
    const parsed = avail.map((p) => {
      const base = parsePropertyText(p.text);
      const rentYear = tgMoney(p.text.match(/([\d,]+)\s*AED\/year/i)?.[1]);
      const size = tgMoney(p.text.match(/([\d,]+)\s*sqft/i)?.[1]);
      const title = (p.text.split('\n').find((l) => /availability|studio|apartment/i.test(l)) || base.title).replace(/^[^A-Za-z]+/, '').slice(0, 140);
      return { title, building: title, area: base.area, beds: base.bedrooms, bedrooms: base.bedrooms, sizeSqft: size, priceAED: rentYear || base.priceAED, price: rentYear || base.priceAED, rentPerYearAED: rentYear, status: 'Available', source: 'telegram-channel', sourceChannel: p.channel, sourcePostId: p.postId, sourceUrl: p.url, sourceFingerprint: `${p.channel}|${title}|${size || ''}`.toLowerCase(), imageUrl: p.imageUrl, postedAt: p.datetime, contact: '@expat2407', notes: p.text.slice(0, 2000) };
    });
    // merge into the same crm object already loaded (avoid clobbering lead save)
    for (const parsedUnit of parsed) {
      if (!crm.units.some((u: any) => u.sourceFingerprint === parsedUnit.sourceFingerprint)) {
        crm.units.unshift({ id: crypto.randomUUID(), userId: oid, ...parsedUnit, createdAt: nowIso(), updatedAt: nowIso() }); unitsAdded++;
      }
    }
  }
  for (const p of posts) {
    if (!insights.some((x: any) => x.channel === p.channel && x.postId === p.postId)) {
      insights.unshift({ channel: p.channel, postId: p.postId, url: p.url, text: p.text.slice(0, 1500), postedAt: p.datetime, savedAt: nowIso() });
      insightsAdded++;
    }
  }
  if (requirements || unitsAdded) await kvSet(env, 'crm', crm);
  if (insightsAdded) await kvSet(env, 'telegram-insights', insights.slice(0, 200));
  return { insightsAdded, requirements, unitsAdded, totalInsights: Math.min(insights.length, 200) };
}
export async function syncTelegramChannels(env: Env, opts: { force?: boolean } = {}) {
  const state: any = await kvGet(env, 'telegram-channel-sync', null);
  if (!opts.force && state?.lastSyncAt && Date.now() - Date.parse(state.lastSyncAt) < 10 * 60_000)
    return { ok: true, cached: true, ...state };
  const f = env.__fetch || fetch; const results: any = {};
  for (const ch of TG_CHANNELS) {
    try {
      const r = await f(`https://t.me/s/${ch.username}`, { headers: { 'user-agent': 'Mozilla/5.0 EstatePulseCRM' } });
      if (!r.ok) throw new Error(`Telegram page ${r.status}`);
      const posts = parseTelegramChannelHtml(await r.text(), ch.username);
      if (ch.kind === 'owner-units') {
        const units = posts.map(parseOwnerUnitPost).filter((u) => u.priceAED);
        results[ch.username] = { posts: posts.length, lastPostId: posts[posts.length - 1]?.postId, ...(await upsertCrmUnits(env, units)) };
      } else {
        results[ch.username] = { posts: posts.length, lastPostId: posts[posts.length - 1]?.postId, ...(await syncInvestorChannel(env, posts)) };
      }
    } catch (e: any) { results[ch.username] = { error: String(e?.message || e).slice(0, 160) }; }
  }
  const next = { lastSyncAt: nowIso(), channels: results };
  await kvSet(env, 'telegram-channel-sync', next);
  return { ok: true, cached: false, ...next };
}
async function telegramChannelSyncRoute(env: Env, req: Request) {
  if (req.method === 'GET') {
    const state: any = await kvGet(env, 'telegram-channel-sync', null);
    return json({ ok: true, channels: TG_CHANNELS.map((c) => `https://t.me/${c.username}`), everyMinutes: 15, lastSync: state });
  }
  if (req.method === 'POST') return json(await syncTelegramChannels(env));
  return json({ error: 'GET or POST only.' }, 405);
}

export async function handleRequest(req: Request, env: Env): Promise<Response> {
  const url = new URL(req.url); const path = url.pathname; const method = req.method;
  try {
    if (!path.startsWith('/api/')) {
      if (env.ASSETS) return env.ASSETS.fetch(req);
      return new Response('EstatePulse Worker (no assets bound in local test)', { status: 200 });
    }
    if (path === '/api/health') {
      let dbOk: boolean | undefined; let dbError: string | undefined;
      if (url.searchParams.get('db') === '1') {
        try { await kvGet(env, 'health-probe', null); dbOk = true; }
        catch (e: any) { dbOk = false; dbError = String(e?.message || e).slice(0, 160); }
      }
      return json({
      status: 'ok', platform: 'cloudflare-workers', hasGeminiKey: Boolean(env.GEMINI_API_KEY),
      billingConfigured: false, dataWritable: Boolean(env.SUPABASE_URL && env.SUPABASE_SERVICE_KEY), dbOk, dbError,
      storage: env.SUPABASE_URL ? 'supabase-kv' : 'memory-local-test-only',
      r2: { enabled: Boolean(env.FILES) }, whatsapp: 'external-bridge (not on Workers)', telegramBotConfigured: Boolean(env.TELEGRAM_BOT_TOKEN),
      });
    }

    if (path === '/api/public/vampiee-chat' && method === 'POST') {
      const b: any = await req.json().catch(() => ({}));
      const message = str(b.message, 1000) || '';
      const guide = vampieeGuideReply(message);
      if (guide) return json({ reply: guide, projects: [] });
      const insights: any[] = await kvGet(env, 'telegram-insights', []);
      const words = message.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 3 && !['what','about','dubai','property','please','tell','with','from'].includes(w));
      const hit = words.length ? insights.map((x: any) => ({ x, score: words.filter((w) => String(x.text).toLowerCase().includes(w)).length })).filter((h: any) => h.score >= 2).sort((a: any, b: any) => b.score - a.score)[0]?.x : null;
      if (hit) return json({ reply: `Investor insight I saved from @DXBHunt (verify live before deciding):\n${String(hit.text).slice(0, 700)}\nSource post: ${hit.url}\nTell me budget, area and timeline and Mark confirms live options on WhatsApp +971585538382.`, projects: [] });
      return json({ reply: `Hi, I'm Vampiee, Mark Stephen's assistant. Ask me about renting procedure, buying cash or mortgage, off-plan steps, selling, payment plans or Golden Visa — or see /guides. Tell me budget, area and timeline and Mark confirms live price/availability on WhatsApp +971585538382.`, projects: [] });
    }
    if (path === '/api/public/offplan-enquiry' && method === 'POST') return offplanEnquiry(env, req);
    if (path === '/api/telegram/webhook') return telegramWebhook(env, req);
    if (path === '/api/telegram/set-webhook') return telegramSetWebhook(env, req);
    if (path === '/api/telegram/sync-channels') return telegramChannelSyncRoute(env, req);
    if (path === '/api/public/agent') return json({ agent: { name: 'Mark Stephen', title: 'Master Dubai Realtor', whatsapp: '+971585538382', instagram: '@masterdubairealtor' } });
    if (path === '/api/public/news') { const c = await news(env, url.searchParams.get('refresh') === '1'); return json({ items: c.items, updatedAt: new Date(c.at).toISOString(), updatedDay: c.day, isToday: c.day === dubaiDay(), timezone: 'Asia/Dubai' }); }
    if (path === '/api/public/dld-transactions') {
      const c: any = await kvGet(env, 'dld-cache', null);
      return c ? json({ ...c, timezone: 'Asia/Dubai', source: 'Dubai Land Department (DLD) open data — registered sales only.' })
        : json({ error: 'DLD data is updating — please check back shortly.' }, 503);
    }
    if (path === '/api/public/secondary') {
      const store: any = await kvGet(env, 'secondary-listings', {}); const oid = await ownerId(env);
      return json({ listings: oid ? (store[oid] || []) : (Object.values(store)[0] || []) });
    }
    if (path === '/api/public/brochures') {
      const list: any[] = await kvGet(env, 'brochures-index', []); const oid = await ownerId(env);
      const byProject: any = {};
      for (const b of list.filter((x) => !oid || x.userId === oid)) if (!byProject[b.projectId]) byProject[b.projectId] = { projectId: b.projectId, projectName: b.projectName, title: b.title, size: b.size, uploadedAt: b.uploadedAt, url: `/api/public/brochures/${b.id}.pdf` };
      return json({ brochures: byProject });
    }
    const brochureFile = path.match(/^\/api\/public\/brochures\/([a-f0-9-]{36})\.pdf$/);
    if (brochureFile) {
      if (!env.FILES) return json({ error: 'Brochure files are not available yet. Please request the brochure on WhatsApp.' }, 501);
      const obj = await env.FILES.get(`brochures/${brochureFile[1]}.pdf`);
      if (!obj) return new Response(null, { status: 404 });
      return new Response(obj.body, { headers: { 'content-type': 'application/pdf', 'cache-control': 'public, max-age=86400' } });
    }
    const photoFile = path.match(/^\/api\/public\/listing-photos\/([\w.-]+)$/);
    if (photoFile) {
      if (!env.FILES) return json({ error: 'Listing photos are not available yet.' }, 501);
      const obj = await env.FILES.get(`listing-photos/${photoFile[1]}`);
      if (!obj) return new Response(null, { status: 404 });
      return new Response(obj.body, { headers: { 'cache-control': 'public, max-age=86400' } });
    }
    // public booking
    if (path === '/api/public/booking/mark' && method === 'GET') {
      const oid = await ownerId(env); if (!oid) return json({ error: 'Booking is not configured yet. Please WhatsApp Mark directly.' }, 503);
      const store: any = await kvGet(env, 'calendar', { settings: {}, bookings: [] });
      const s = store.settings[oid] || DEFAULT_SETTINGS; const date = url.searchParams.get('date') || '';
      return json({ agent: { name: 'Mark Stephen', title: 'Master Dubai Realtor · Broker', whatsapp: '+971585538382' }, settings: { enabled: s.enabled, days: s.days, startTime: s.startTime, endTime: s.endTime, slotMins: s.slotMins, timezone: s.timezone }, date, slots: date ? slotsFor(store, oid, s, date) : [] });
    }
    if (path === '/api/public/booking/mark' && method === 'POST') {
      if (rateLimited(req, 5)) return json({ error: 'Too many requests. Please try again shortly.' }, 429);
      const b: any = await req.json().catch(() => ({}));
      if (str(b.website, 100)) return json({ ok: true });
      const oid = await ownerId(env); if (!oid) return json({ error: 'Booking is not configured yet. Please WhatsApp Mark directly.' }, 503);
      const store: any = await kvGet(env, 'calendar', { settings: {}, bookings: [] });
      const s = store.settings[oid] || DEFAULT_SETTINGS;
      const type = ['meeting', 'site-visit', 'zoom'].includes(b.type) ? b.type : 'meeting';
      const date = str(b.date, 10) || '', time = str(b.time, 5) || '', name = str(b.name, 120), whatsapp = str(b.whatsapp, 40);
      if (!name) return json({ error: 'Please enter your name.' }, 400);
      if (!whatsapp || whatsapp.replace(/\D/g, '').length < 7) return json({ error: 'Please enter a valid WhatsApp number with country code.' }, 400);
      if (!slotsFor(store, oid, s, date).includes(time)) return json({ error: 'That time is no longer available. Please pick another slot.' }, 409);
      const bk: any = { id: crypto.randomUUID(), userId: oid, type, date, time, durationMins: s.slotMins, name, whatsapp, project: str(b.project, 200), notes: str(b.notes, 1000), status: 'pending', source: 'public', createdAt: nowIso(), updatedAt: nowIso() };
      store.bookings.push(bk); await kvSet(env, 'calendar', store);
      // mirror into Pipeline (merge by phone tail)
      const crm = await loadCrm(env);
      const tail = whatsapp.replace(/\D/g, '').slice(-9);
      const existing = crm.leads.find((l: any) => l.userId === oid && (l.whatsapp || l.contact || '').replace(/\D/g, '').slice(-9) === tail);
      if (existing) { existing.status = 'viewing'; existing.viewingIntent = `${date} ${time}`; existing.nextFollowUp = date; existing.updatedAt = nowIso(); bk.leadId = existing.id; }
      else { bk.leadId = crypto.randomUUID(); crm.leads.push({ id: bk.leadId, userId: oid, name, contact: whatsapp, whatsapp, interest: bk.project || type, source: 'booking-page', status: 'viewing', priority: 'warm', viewingIntent: `${date} ${time}`, nextFollowUp: date, notes: `Booking request ${type} ${date} ${time} Asia/Dubai`, createdAt: nowIso(), updatedAt: nowIso() }); }
      await kvSet(env, 'crm', crm);
      const { userId, ...pub } = bk;
      return json({ ok: true, booking: pub, confirmation: `Hi ${name.split(/\s+/)[0]}, your ${type} request on ${date} at ${time} (Dubai time) is received — I will confirm shortly. — Mark, Master Dubai Realtor`, icsUrl: `/api/public/booking/mark/${bk.id}/ics` }, 201);
    }
    const icsMatch = path.match(/^\/api\/public\/booking\/mark\/([\w-]+)\/ics$/);
    if (icsMatch) {
      const store: any = await kvGet(env, 'calendar', { settings: {}, bookings: [] });
      const bk = store.bookings.find((x: any) => x.id === icsMatch[1]);
      if (!bk) return new Response(null, { status: 404 });
      const fmt = (ms: number) => new Date(ms).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
      const body = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//EstatePulse//Booking//EN', 'BEGIN:VEVENT', `UID:${bk.id}@estatepulse`, `DTSTAMP:${fmt(Date.now())}`, `DTSTART:${fmt(dubaiMs(bk.date, bk.time))}`, `DTEND:${fmt(dubaiMs(bk.date, bk.time) + bk.durationMins * 60000)}`, `SUMMARY:${bk.type} with Mark Stephen, Master Dubai Realtor`, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
      return new Response(body, { headers: { 'content-type': 'text/calendar; charset=utf-8', 'content-disposition': 'attachment; filename="estatepulse-booking.ics"' } });
    }
    // WhatsApp bridge (external local/Vampiee process; never on Workers)
    if (path.startsWith('/api/whatsapp/')) {
      if (path === '/api/whatsapp/status') return json({ connected: false, mode: 'external-bridge', note: 'WhatsApp QR runs on Mark laptop/Vampiee bridge, not Cloudflare. Leads arrive via /api/public/offplan-enquiry source=whatsapp.' });
      return json({ error: 'WhatsApp runs via the external local bridge, not on Cloudflare Workers. See CLOUDFLARE-FREE.md.' }, 501);
    }
    // channel partners: signup + public referral link
    if (path === '/api/partners/signup' && method === 'POST') {
      if (rateLimited(req, 10)) return json({ error: 'Too many requests. Please try again shortly.' }, 429);
      const b: any = await req.json().catch(() => ({}));
      const email = str(b.email, 160)?.toLowerCase(), pw = String(b.password || ''), name = str(b.name, 120), whatsapp = str(b.whatsapp, 40);
      if (!name) return json({ error: 'Enter your full name.' }, 400);
      if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json({ error: 'Enter a valid email.' }, 400);
      if (!whatsapp || whatsapp.replace(/\D/g, '').length < 7) return json({ error: 'Enter WhatsApp with country code.' }, 400);
      if (pw.length < 8) return json({ error: 'Password must be at least 8 characters.' }, 400);
      if (b.agreementAccepted !== true) return json({ error: 'Please read and accept the Channel Partner Agreement.' }, 400);
      const users = await loadUsers(env);
      if (users.some((u) => u.email === email)) return json({ error: 'Account already exists. Please log in.' }, 409);
      const user = { id: crypto.randomUUID(), email, name, role: 'partner', passwordHash: await hashPassword(pw), createdAt: nowIso() };
      users.push(user); await kvSet(env, 'users', users);
      const ip = req.headers.get('cf-connecting-ip') || '';
      const partner = { id: crypto.randomUUID(), userId: user.id, name, email, whatsapp, code: partnerCode(name), status: 'pending', commissionPct: PARTNER_DEFAULT_COMMISSION_PCT, agreementAcceptedAt: nowIso(), agreementVersion: PARTNER_AGREEMENT_VERSION, ipHash: ip ? (await sha256hex(ip)).slice(0, 32) : undefined, createdAt: nowIso(), updatedAt: nowIso() };
      const store = await loadPartners(env); store.partners.push(partner); await kvSet(env, 'channel-partners', store);
      return json({ token: await signToken(env, user), user: pubUser(user), partner: pubPartner(partner), message: 'Partner account created. Mark will approve it, then you can refer clients.' }, 201);
    }
    if (path === '/api/public/partner-referral' && method === 'POST') {
      if (rateLimited(req, 10)) return json({ error: 'Too many requests. Please try again shortly.' }, 429);
      const b: any = await req.json().catch(() => ({}));
      if (str(b.website, 100)) return json({ ok: true });
      const store = await loadPartners(env);
      const partner = store.partners.find((p: any) => p.code === str(b.partnerCode || b.code, 60) && p.status === 'active');
      if (!partner) return json({ error: 'This referral link is not active. Please contact Mark on WhatsApp +971585538382.' }, 404);
      const r: any = await createPartnerReferral(env, partner, b, 'referral-link');
      if (r.error) return json({ error: r.error }, r.status || 400);
      return json({ ok: true, referralId: r.referral.id, duplicate: r.duplicate, message: 'Thank you — Mark Stephen will contact you personally. Price, availability and terms are subject to confirmation.' }, 201);
    }
    // auth
    if (path === '/api/auth/signup' && method === 'POST') {
      const b: any = await req.json().catch(() => ({}));
      const email = str(b.email, 160)?.toLowerCase(), pw = String(b.password || '');
      if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json({ error: 'Enter a valid email.' }, 400);
      if (pw.length < 8) return json({ error: 'Password must be at least 8 characters.' }, 400);
      const users = await loadUsers(env);
      if (users.some((u) => u.email === email)) return json({ error: 'Account already exists. Please log in.' }, 409);
      const user = { id: crypto.randomUUID(), email, name: str(b.name, 120), passwordHash: await hashPassword(pw), createdAt: nowIso() };
      users.push(user); await kvSet(env, 'users', users);
      return json({ token: await signToken(env, user), user: pubUser(user) }, 201);
    }
    if (path === '/api/auth/login' && method === 'POST') {
      const b: any = await req.json().catch(() => ({}));
      const email = str(b.email, 160)?.toLowerCase() || '';
      const user = (await loadUsers(env)).find((u) => u.email === email);
      if (!user) return json({ error: 'Invalid email or password.' }, 401);
      if (!String(user.passwordHash || '').startsWith('pbkdf2:'))
        return json({ error: 'This account was migrated from Render. Set a new password once via Change Password flow / admin reset, then log in.', code: 'LEGACY_PASSWORD_RESET_REQUIRED' }, 409);
      if (!(await verifyPassword(String(b.password || ''), user.passwordHash))) return json({ error: 'Invalid email or password.' }, 401);
      return json({ token: await signToken(env, user), user: pubUser(user) });
    }
    // password reset (public; generic responses, rate-limited)
    if (path === '/api/auth/reset-request' && method === 'POST') {
      if (rateLimited(req, 5)) return json({ error: 'Too many requests. Please try again shortly.' }, 429);
      const b: any = await req.json().catch(() => ({}));
      const email = str(b.email, 160)?.toLowerCase() || '';
      void email;
      // No email service on free tier yet, so no token is created here
      // (creating one would invalidate an assistant-issued link). Response
      // is identical whether or not the account exists.
      return json({ ok: true, message: 'If that email has an account, a reset link will be sent. If you do not receive it, WhatsApp Mark on +971585538382.' });
    }
    if (path === '/api/auth/reset-link' && method === 'POST') {
      if (rateLimited(req, 5)) return json({ error: 'Too many requests. Please try again shortly.' }, 429);
      const b: any = await req.json().catch(() => ({}));
      const email = str(b.email, 160)?.toLowerCase() || '';
      const codeHash = await sha256hex(String(b.bootstrapCode || ''));
      const allowedHash = env.RESET_BOOTSTRAP_HASH || '';
      const caller = await authUser(env, req);
      const isOwner = caller && caller.email === (env.LEAD_INTAKE_OWNER_EMAIL || '').toLowerCase();
      if (!isOwner && !(allowedHash && timingSafeEq(codeHash, allowedHash)))
        return json({ error: 'Not authorized.' }, 403);
      const user = (await loadUsers(env)).find((u) => u.email === email);
      if (!user) return json({ error: 'Account not found.' }, 404);
      const { token, expiresAt } = await createResetToken(env, user);
      return json({ ok: true, resetUrl: `/reset-password?token=${token}`, expiresAt });
    }
    if (path === '/api/auth/reset-password' && method === 'POST') {
      if (rateLimited(req, 10)) return json({ error: 'Too many requests. Please try again shortly.' }, 429);
      const b: any = await req.json().catch(() => ({}));
      const token = String(b.token || ''), pw = String(b.newPassword || '');
      if (pw.length < 8) return json({ error: 'Password must be at least 8 characters.' }, 400);
      const store = await loadResets(env);
      const hash = await sha256hex(token);
      const rec = store.tokens.find((t: any) => timingSafeEq(String(t.tokenHash || ''), hash));
      if (!rec || rec.usedAt || Date.parse(rec.expiresAt) <= Date.now())
        return json({ error: 'This reset link is invalid or expired. Please request a new one.' }, 400);
      const users = await loadUsers(env);
      const u = users.find((x) => x.id === rec.userId);
      if (!u) return json({ error: 'This reset link is invalid or expired. Please request a new one.' }, 400);
      u.passwordHash = await hashPassword(pw);
      await kvSet(env, 'users', users);
      rec.usedAt = nowIso();
      store.tokens = store.tokens.filter((t: any) => t.userId !== u.id || t.id === rec.id);
      await kvSet(env, 'password-resets', store);
      return json({ ok: true, message: 'Password set. You can now log in.' });
    }
    const user = await authUser(env, req);
    if (!user) return json({ error: 'Please log in.' }, 401);
    if (path === '/api/auth/me') return json({ user: pubUser(user) });
    // channel partner dashboard + Mark admin
    if (path.startsWith('/api/partners/')) {
      const store = await loadPartners(env);
      const isOwner = user.email === (env.LEAD_INTAKE_OWNER_EMAIL || '').toLowerCase();
      const myPartner = store.partners.find((p: any) => p.userId === user.id);
      if (path === '/api/partners/me' && method === 'GET') {
        if (!myPartner) return json({ error: 'No partner profile for this account.', isOwner }, 404);
        const shareOf = (r: any) => Math.round((r.commissionAmountAED || 0) * (r.secondPartnerId === myPartner.id ? (r.splitSecondPct || 0) : 100 - (r.secondPartnerId ? (r.splitSecondPct || 0) : 0)) / 100);
        const referrals = store.referrals.filter((r: any) => r.partnerId === myPartner.id || r.secondPartnerId === myPartner.id).sort((a: any, b: any) => String(b.createdAt).localeCompare(String(a.createdAt))).map((r: any) => ({ ...r, myCommissionAED: shareOf(r) }));
        const totals = { referrals: referrals.length, closed: referrals.filter((r: any) => r.status === 'closed').length, pendingAED: referrals.filter((r: any) => r.commissionStatus === 'pending' || r.commissionStatus === 'earned').reduce((s: number, r: any) => s + r.myCommissionAED, 0), paidAED: referrals.filter((r: any) => r.commissionStatus === 'paid').reduce((s: number, r: any) => s + r.myCommissionAED, 0) };
        return json({ partner: pubPartner(myPartner), referrals, totals, referralLink: `/partners?ref=${myPartner.code}` });
      }
      if (path === '/api/partners/referrals' && method === 'POST') {
        if (!myPartner) return json({ error: 'No partner profile for this account.' }, 403);
        if (myPartner.status !== 'active') return json({ error: `Your partner account is ${myPartner.status}. Mark must approve it before referrals.` }, 403);
        const b: any = await req.json().catch(() => ({}));
        const r: any = await createPartnerReferral(env, myPartner, b, 'partner-dashboard');
        if (r.error) return json({ error: r.error }, r.status || 400);
        return json({ ok: true, referral: r.referral, duplicate: r.duplicate, priority: r.priority, score: r.score }, 201);
      }
      const myRefDel = path.match(/^\/api\/partners\/referrals\/([\w-]+)$/);
      if (myRefDel && method === 'DELETE' && myPartner) {
        const ref = store.referrals.find((r: any) => r.id === myRefDel[1] && r.partnerId === myPartner.id);
        if (!ref) return json({ error: 'Referral not found.' }, 404);
        store.referrals = store.referrals.filter((r: any) => r.id !== ref.id); await kvSet(env, 'channel-partners', store);
        return json({ deleted: true });
      }
      if (path.startsWith('/api/partners/admin')) {
        if (!isOwner) return json({ error: 'Only Mark can manage channel partners.' }, 403);
        if (path === '/api/partners/admin' && method === 'GET')
          return json({ partners: store.partners.map(pubPartner), referrals: [...store.referrals].sort((a: any, b: any) => String(b.createdAt).localeCompare(String(a.createdAt))) });
        const pMatch = path.match(/^\/api\/partners\/admin\/partners\/([\w-]+)$/);
        if (pMatch && method === 'PATCH') {
          const p = store.partners.find((x: any) => x.id === pMatch[1]); if (!p) return json({ error: 'Partner not found.' }, 404);
          const b: any = await req.json().catch(() => ({}));
          if (['pending', 'active', 'suspended'].includes(b.status)) p.status = b.status;
          if (b.commissionPct !== undefined) { const pct = Number(b.commissionPct); if (!Number.isFinite(pct) || pct < 0 || pct > 100) return json({ error: 'Commission % must be 0–100.' }, 400); p.commissionPct = pct; }
          p.updatedAt = nowIso(); await kvSet(env, 'channel-partners', store); return json({ partner: pubPartner(p) });
        }
        if (pMatch && method === 'DELETE') {
          const p = store.partners.find((x: any) => x.id === pMatch[1]); if (!p) return json({ error: 'Partner not found.' }, 404);
          store.partners = store.partners.filter((x: any) => x.id !== p.id);
          store.referrals = store.referrals.filter((r: any) => r.partnerId !== p.id);
          await kvSet(env, 'channel-partners', store);
          const users = await loadUsers(env); await kvSet(env, 'users', users.filter((u) => u.id !== p.userId));
          return json({ deleted: true });
        }
        const rMatch = path.match(/^\/api\/partners\/admin\/referrals\/([\w-]+)$/);
        if (rMatch && method === 'PATCH') {
          const r = store.referrals.find((x: any) => x.id === rMatch[1]); if (!r) return json({ error: 'Referral not found.' }, 404);
          const b: any = await req.json().catch(() => ({}));
          if (['new', 'qualified', 'viewing', 'booked', 'closed', 'lost', 'junk', 'duplicate'].includes(b.status)) r.status = b.status;
          if (b.commissionPct !== undefined) r.commissionPct = Math.min(100, Math.max(0, Number(b.commissionPct) || 0));
          if (b.commissionAmountAED !== undefined) r.commissionAmountAED = num(b.commissionAmountAED) || 0;
          if (b.secondPartnerId !== undefined) {
            if (!b.secondPartnerId) { r.secondPartnerId = null; r.secondPartnerName = null; r.splitSecondPct = 0; }
            else { const sp = store.partners.find((x: any) => x.id === b.secondPartnerId); if (!sp) return json({ error: 'Second partner not found.' }, 404); if (sp.id === r.partnerId) return json({ error: 'Second partner must be a different partner.' }, 400); r.secondPartnerId = sp.id; r.secondPartnerName = sp.name; if (!r.splitSecondPct) r.splitSecondPct = 50; }
          }
          if (b.splitSecondPct !== undefined) { const sp2 = Number(b.splitSecondPct); if (!Number.isFinite(sp2) || sp2 < 0 || sp2 > 100) return json({ error: 'Split % must be 0–100.' }, 400); r.splitSecondPct = sp2; }
          if (['none', 'pending', 'earned', 'paid'].includes(b.commissionStatus)) r.commissionStatus = b.commissionStatus;
          if (str(b.adminNotes, 1000)) r.adminNotes = str(b.adminNotes, 1000);
          if (r.status === 'closed' && r.commissionStatus === 'none' && r.commissionAmountAED > 0) r.commissionStatus = 'pending';
          r.updatedAt = nowIso(); await kvSet(env, 'channel-partners', store);
          // mirror status onto CRM lead
          const crm = await loadCrm(env); const lead = crm.leads.find((l: any) => l.id === r.leadId);
          if (lead) { const map: any = { qualified: 'contacted', viewing: 'viewing', booked: 'offer', closed: 'closed', lost: 'lost', junk: 'junk' }; if (map[r.status]) lead.status = map[r.status]; lead.updatedAt = nowIso(); await kvSet(env, 'crm', crm); }
          return json({ referral: r });
        }
        if (rMatch && method === 'DELETE') {
          const r = store.referrals.find((x: any) => x.id === rMatch[1]); if (!r) return json({ error: 'Referral not found.' }, 404);
          store.referrals = store.referrals.filter((x: any) => x.id !== r.id); await kvSet(env, 'channel-partners', store);
          return json({ deleted: true });
        }
      }
      return json({ error: 'Partner route not found.' }, 404);
    }
    if ((user.role || 'broker') === 'partner' && !path.startsWith('/api/auth/'))
      return json({ error: 'Partner accounts can only use the Channel Partner dashboard at /partners.' }, 403);
    if (path === '/api/auth/change-password' && method === 'POST') {
      const b: any = await req.json().catch(() => ({}));
      if (String(b.newPassword || '').length < 8) return json({ error: 'Password must be at least 8 characters.' }, 400);
      if (String(user.passwordHash || '').startsWith('pbkdf2:') && !(await verifyPassword(String(b.currentPassword || ''), user.passwordHash)))
        return json({ error: 'Current password is incorrect.' }, 401);
      const users = await loadUsers(env);
      const u = users.find((x) => x.id === user.id); u.passwordHash = await hashPassword(String(b.newPassword));
      await kvSet(env, 'users', users); return json({ ok: true });
    }
    if (path === '/api/auth/profile' && method === 'PATCH') {
      const b: any = await req.json().catch(() => ({}));
      const users = await loadUsers(env); const u = users.find((x) => x.id === user.id);
      if (str(b.name, 120)) u.name = str(b.name, 120);
      await kvSet(env, 'users', users); return json({ user: pubUser(u) });
    }
    if (path === '/api/billing/status') return json({ configured: false, demo: true, note: 'Stripe not configured on free version; leads-first, no charging.' });
    // CRM leads
    if (path === '/api/leads' && method === 'GET') {
      const crm = await loadCrm(env);
      const mine = crm.leads.filter((l: any) => l.userId === user.id);
      let leads = url.searchParams.get('includeJunk') === 'true' ? mine : mine.filter((l: any) => l.status !== 'junk');
      const q = (url.searchParams.get('q') || '').toLowerCase();
      if (q) leads = leads.filter((l: any) => JSON.stringify(l).toLowerCase().includes(q));
      const statuses = ['new', 'contacted', 'no_answer', 'viewing', 'offer', 'closed', 'lost', 'junk'];
      return json({ leads, total: mine.filter((l: any) => l.status !== 'junk').length, junkTotal: mine.filter((l: any) => l.status === 'junk').length, counts: Object.fromEntries(statuses.map((s) => [s, mine.filter((l: any) => l.status === s).length])) });
    }
    if (path === '/api/leads' && method === 'POST') {
      const b: any = await req.json().catch(() => ({}));
      if (!str(b.name, 120)) return json({ error: 'Name is required.' }, 400);
      const crm = await loadCrm(env);
      const lead: any = { id: crypto.randomUUID(), userId: user.id, name: str(b.name, 120), contact: str(b.contact, 200), whatsapp: str(b.whatsapp, 40), budgetAED: num(b.budgetAED), area: str(b.area, 120), beds: parseBeds(b.beds), interest: str(b.interest, 200), timeline: str(b.timeline, 120), finance: str(b.finance, 80), buyerType: str(b.buyerType, 60), viewingIntent: str(b.viewingIntent, 120), notes: str(b.notes, 3000), source: str(b.source, 60) || 'manual', status: 'new', createdAt: nowIso(), updatedAt: nowIso() };
      lead.priority = qualifyLead(lead).priority;
      crm.leads.push(lead); await kvSet(env, 'crm', crm);
      return json({ lead }, 201);
    }
    if (path === '/api/leads/import' && method === 'POST') {
      const b: any = await req.json().catch(() => ({}));
      const rows = Array.isArray(b.leads) ? b.leads.slice(0, 500) : [];
      const crm = await loadCrm(env);
      const tail = (v?: string) => { const d = String(v || '').replace(/\D/g, ''); return d.length >= 9 ? d.slice(-9) : ''; };
      const normC = (v?: string) => String(v || '').toLowerCase().replace(/[^a-z0-9@.]/g, '');
      const normT = (v?: string) => String(v || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
      // Dedupe by phone tail / email when a contact exists; name+interest
      // only for contact-less rows (distinct-phone leads sharing a name or
      // interest must not be skipped).
      const seen = new Set<string>(); const seenName = new Set<string>();
      for (const l of crm.leads.filter((x: any) => x.userId === user.id)) {
        if (tail(l.whatsapp)) seen.add('t:' + tail(l.whatsapp));
        if (tail(l.contact)) seen.add('t:' + tail(l.contact));
        if (normC(l.contact).length >= 4) seen.add('c:' + normC(l.contact));
        seenName.add('n:' + normT(l.name) + '|' + normT(l.interest));
      }
      let created = 0, skipped = 0;
      for (const r of rows) {
        const name = str(r.name, 120); if (!name) { skipped++; continue; }
        const contact = str(r.contact, 200) || str(r.email, 200);
        const contactKeys = [tail(contact) && 't:' + tail(contact), tail(r.email) && 't:' + tail(r.email), normC(contact).length >= 4 && 'c:' + normC(contact), normC(r.email).length >= 4 && 'c:' + normC(r.email)].filter(Boolean) as string[];
        const nameKey = 'n:' + normT(name) + '|' + normT(r.interest);
        const keys = contactKeys.length ? contactKeys : [nameKey];
        if (!contactKeys.length && seenName.has(nameKey)) { skipped++; continue; }
        if (keys.some((k) => seen.has(k))) { skipped++; continue; }
        const lead: any = { id: crypto.randomUUID(), userId: user.id, name, contact, whatsapp: tail(contact) ? contact : undefined, interest: str(r.interest, 200), notes: str(r.notes, 3000), source: str(r.source, 60) || 'import', sourceKey: 'import:' + keys[keys.length - 1], status: ['new','contacted','no_answer','viewing','offer','closed','lost','junk'].includes(r.status) ? r.status : 'new', nextFollowUp: str(r.nextFollowUp, 40), tags: Array.isArray(r.tags) ? r.tags.slice(0, 10) : undefined, createdAt: nowIso(), updatedAt: nowIso() };
        lead.priority = ['hot','warm','cold'].includes(r.priority) ? r.priority : qualifyLead(lead).priority;
        crm.leads.push(lead); keys.forEach((k) => seen.add(k)); seenName.add(nameKey); created++;
      }
      await kvSet(env, 'crm', crm);
      return json({ created, skipped, total: crm.leads.filter((l: any) => l.userId === user.id && l.status !== 'junk').length });
    }
    if (path === '/api/leads/export.csv') {
      const crm = await loadCrm(env);
      const rows = [['Date', 'Name', 'Contact', 'Status', 'Interest', 'BudgetAED', 'Priority', 'Source', 'Notes'],
        ...crm.leads.filter((l: any) => l.userId === user.id && l.status !== 'junk').map((l: any) => [l.createdAt, l.name, l.whatsapp || l.contact || '', l.status, l.interest || '', l.budgetAED || '', l.priority || '', l.source || '', (l.notes || '').replace(/\n/g, ' ')])];
      return new Response(rows.map((r: any[]) => r.map((c: any) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n'), { headers: { 'content-type': 'text/csv', 'content-disposition': 'attachment; filename="estatepulse-leads.csv"' } });
    }
    if (path === '/api/notifications') {
      const crm = await loadCrm(env);
      const unread = crm.leads.filter((l: any) => l.userId === user.id && l.status !== 'junk' && !l.readAt && !String(l.sourceKey || '').startsWith('import:'));
      return json({ unread: unread.length, leads: unread.slice(-20) });
    }
    const leadMatch = path.match(/^\/api\/leads\/([\w-]+)(\/(junk|restore|auto-reply|submit-developer))?$/);
    if (leadMatch) {
      const crm = await loadCrm(env);
      const lead = crm.leads.find((l: any) => l.id === leadMatch[1] && l.userId === user.id);
      if (!lead) return json({ error: 'Lead not found.' }, 404);
      const action = leadMatch[3];
      if (method === 'DELETE' && !action) { crm.leads = crm.leads.filter((l: any) => l.id !== lead.id); await kvSet(env, 'crm', crm); return json({ deleted: true }); }
      if (method === 'PATCH' && !action) {
        const b: any = await req.json().catch(() => ({}));
        for (const k of ['name', 'contact', 'whatsapp', 'area', 'interest', 'timeline', 'finance', 'buyerType', 'viewingIntent', 'notes', 'status', 'priority', 'nextFollowUp', 'readAt', 'tags', 'country']) if (b[k] !== undefined) lead[k] = typeof b[k] === 'string' ? b[k].slice(0, 3000) : b[k];
        if (b.budgetAED !== undefined) lead.budgetAED = num(b.budgetAED);
        lead.updatedAt = nowIso(); await kvSet(env, 'crm', crm); return json({ lead });
      }
      if (action === 'junk') { const b: any = await req.json().catch(() => ({})); lead.previousStatus = lead.status; lead.status = 'junk'; lead.junkReason = str(b.reason, 200) || 'Marked junk by Mark'; lead.junkedAt = nowIso(); lead.readAt = lead.readAt || lead.junkedAt; lead.updatedAt = nowIso(); await kvSet(env, 'crm', crm); return json({ lead }); }
      if (action === 'restore') { lead.status = lead.previousStatus && lead.previousStatus !== 'junk' ? lead.previousStatus : 'new'; lead.junkReason = undefined; lead.junkedAt = undefined; lead.updatedAt = nowIso(); await kvSet(env, 'crm', crm); return json({ lead }); }
      if (action === 'auto-reply') return json({ draft: buildAutoReply(lead), note: 'Template only — nothing sent. WhatsApp sending is via external bridge/Mark.' });
      if (action === 'submit-developer') {
        const b: any = await req.json().catch(() => ({}));
        const q = qualifyLead(lead);
        if (q.priority === 'cold' && !b.overrideCold) return json({ error: `Lead is COLD (${q.score}/100, missing: ${q.missing.join(', ')}). Qualify first, or resend with overrideCold:true.`, qualification: q }, 409);
        lead.submittedTo = str(b.developer, 120); lead.submittedProject = str(b.project, 200) || lead.interest; lead.submittedAt = nowIso();
        lead.submissionSummary = buildSubmissionSummary(lead, { developer: lead.submittedTo || 'Developer', project: lead.submittedProject || '', agentName: 'Mark Stephen, Master Dubai Realtor', agentCode: str(b.agentCode, 60) });
        lead.updatedAt = nowIso(); await kvSet(env, 'crm', crm);
        return json({ lead, summary: lead.submissionSummary });
      }
    }
    if (path === '/api/inventory' && method === 'GET') {
      const crm = await loadCrm(env); const q = (url.searchParams.get('q') || '').toLowerCase();
      let units = crm.units.filter((u: any) => u.userId === user.id);
      if (q) units = units.filter((u: any) => JSON.stringify(u).toLowerCase().includes(q));
      return json({ units, total: units.length });
    }
    const invMatch = path.match(/^\/api\/inventory\/([\w-]+)$/);
    if (invMatch && method === 'DELETE') {
      const crm = await loadCrm(env); const before = crm.units.length;
      crm.units = crm.units.filter((u: any) => !(u.id === invMatch[1] && u.userId === user.id));
      if (crm.units.length === before) return json({ error: 'Unit not found.' }, 404);
      await kvSet(env, 'crm', crm); return json({ deleted: true });
    }
    if (path === '/api/calendar' && method === 'GET') {
      const store: any = await kvGet(env, 'calendar', { settings: {}, bookings: [] });
      const bookings = store.bookings.filter((b: any) => b.userId === user.id).sort((a: any, b: any) => dubaiMs(a.date, a.time) - dubaiMs(b.date, b.time));
      return json({ settings: store.settings[user.id] || DEFAULT_SETTINGS, bookings, reminders: bookings.filter((b: any) => (b.status === 'pending' || b.status === 'confirmed') && dubaiMs(b.date, b.time) > Date.now() && dubaiMs(b.date, b.time) - Date.now() < 48 * 3600000) });
    }
    if (path === '/api/calendar/settings' && method === 'PUT') {
      const b: any = await req.json().catch(() => ({}));
      const store: any = await kvGet(env, 'calendar', { settings: {}, bookings: [] });
      store.settings[user.id] = { ...DEFAULT_SETTINGS, ...b, timezone: 'Asia/Dubai' };
      await kvSet(env, 'calendar', store); return json({ settings: store.settings[user.id] });
    }
    const bkMatch = path.match(/^\/api\/calendar\/bookings\/([\w-]+)$/);
    if (bkMatch && method === 'PATCH') {
      const b: any = await req.json().catch(() => ({}));
      const store: any = await kvGet(env, 'calendar', { settings: {}, bookings: [] });
      const bk = store.bookings.find((x: any) => x.id === bkMatch[1] && x.userId === user.id);
      if (!bk) return json({ error: 'Booking not found.' }, 404);
      if (['pending', 'confirmed', 'declined', 'cancelled'].includes(b.status)) bk.status = b.status;
      if (str(b.date, 10)) bk.date = str(b.date, 10); if (str(b.time, 5)) bk.time = str(b.time, 5);
      bk.updatedAt = nowIso(); await kvSet(env, 'calendar', store); return json({ booking: bk });
    }
    // generic kv-backed collections (workspace/campaigns/autoreplies/settings)
    const generic: Record<string, string> = {
      '/api/campaigns': 'campaigns', '/api/autoreplies': 'autoreplies',
      '/api/workspace/prefs': 'workspace-prefs', '/api/settings/auto-reply': 'settings-auto-reply',
      '/api/settings/sheet-sync': 'settings-sheet-sync',
    };
    if (generic[path]) {
      const key = `${generic[path]}:${user.id}`;
      if (method === 'GET') return json(await kvGet(env, key, path.includes('campaigns') ? { campaigns: [] } : {}));
      if (method === 'PUT' || method === 'POST') { const b = await req.json().catch(() => ({})); await kvSet(env, key, b); return json({ ok: true, saved: b }); }
    }
    if (path.startsWith('/api/workspace/')) {
      const store: any = await kvGet(env, 'workspace', { publish: [], tickets: [], reports: [], targets: [], commissions: [], equipment: [], attendance: [], offers: [], prefs: {} });
      const parts = path.split('/').filter(Boolean); // api, workspace, coll, id?
      const coll = parts[2];
      if (coll === 'summary') return json({ publishPending: (store.publish || []).filter((i: any) => i.userId === user.id && i.status === 'pending').length, offers: (store.offers || []).filter((i: any) => i.userId === user.id).length });
      if (!Array.isArray(store[coll])) return json({ error: 'Unknown workspace collection.' }, 404);
      if (method === 'GET' && !parts[3]) return json({ items: store[coll].filter((i: any) => i.userId === user.id) });
      if (method === 'POST' && !parts[3]) { const b: any = await req.json().catch(() => ({})); const item = { ...b, id: crypto.randomUUID(), userId: user.id, createdAt: nowIso(), updatedAt: nowIso() }; store[coll].push(item); await kvSet(env, 'workspace', store); return json({ item }, 201); }
      const item = store[coll].find((i: any) => i.id === parts[3] && i.userId === user.id);
      if (!item) return json({ error: 'Item not found.' }, 404);
      if (method === 'PATCH') { Object.assign(item, await req.json().catch(() => ({})), { id: item.id, userId: user.id, updatedAt: nowIso() }); await kvSet(env, 'workspace', store); return json({ item }); }
      if (method === 'DELETE') { store[coll] = store[coll].filter((i: any) => i.id !== item.id); await kvSet(env, 'workspace', store); return json({ deleted: true }); }
    }
    if (path === '/api/brochures' && method === 'GET') {
      const list: any[] = await kvGet(env, 'brochures-index', []);
      return json({ brochures: list.filter((b) => b.userId === user.id).map((b) => ({ ...b, url: `/api/public/brochures/${b.id}.pdf` })) });
    }
    if (path === '/api/brochures' && method === 'POST') {
      if (!env.FILES) return json({ error: 'Brochure uploads are not available yet (file storage pending).' }, 501);
      const b: any = await req.json().catch(() => ({}));
      const projectId = (str(b.projectId, 80) || '').toLowerCase().replace(/[^a-z0-9-]/g, '-');
      const projectName = str(b.projectName, 160);
      const m = /^data:application\/pdf;base64,([A-Za-z0-9+/=\s]+)$/.exec(String(b.dataUrl || ''));
      if (!projectId || !projectName) return json({ error: 'Pick a project first.' }, 400);
      if (!m) return json({ error: 'Upload a PDF brochure.' }, 400);
      const bytes = Uint8Array.from(atob(m[1].replace(/\s/g, '')), (c) => c.charCodeAt(0));
      if (!bytes.length || bytes.length > 20_000_000 || new TextDecoder().decode(bytes.slice(0, 5)) !== '%PDF-') return json({ error: 'Brochure must be a valid PDF under 20MB.' }, 400);
      const list: any[] = await kvGet(env, 'brochures-index', []);
      const old = list.find((x) => x.userId === user.id && x.projectId === projectId);
      const brochure = { id: crypto.randomUUID(), userId: user.id, projectId, projectName, title: str(b.title, 160) || `${projectName} brochure`, fileName: str(b.fileName, 180) || 'brochure.pdf', size: bytes.length, uploadedAt: nowIso() };
      await env.FILES.put(`brochures/${brochure.id}.pdf`, bytes, { httpMetadata: { contentType: 'application/pdf' } });
      if (old) await env.FILES.delete(`brochures/${old.id}.pdf`).catch(() => {});
      await kvSet(env, 'brochures-index', [brochure, ...list.filter((x) => !(x.userId === user.id && x.projectId === projectId))]);
      return json({ brochure: { ...brochure, url: `/api/public/brochures/${brochure.id}.pdf` } }, 201);
    }
    const brochureDel = path.match(/^\/api\/brochures\/([\w-]+)$/);
    if (brochureDel && method === 'DELETE') {
      const list: any[] = await kvGet(env, 'brochures-index', []);
      const b = list.find((x) => x.id === brochureDel[1] && x.userId === user.id);
      if (!b) return json({ error: 'Brochure not found.' }, 404);
      if (env.FILES) await env.FILES.delete(`brochures/${b.id}.pdf`).catch(() => {});
      await kvSet(env, 'brochures-index', list.filter((x) => x.id !== b.id));
      return json({ ok: true });
    }
    if (path === '/api/listing-photos' && method === 'POST') {
      if (!env.FILES) return json({ error: 'Photo uploads are not available yet (file storage pending).' }, 501);
      const b: any = await req.json().catch(() => ({}));
      const m = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(String(b.dataUrl || ''));
      if (!m) return json({ error: 'Upload a JPG/PNG/WebP photo.' }, 400);
      const bytes = Uint8Array.from(atob(m[2]), (c) => c.charCodeAt(0));
      if (bytes.length > 8_000_000) return json({ error: 'Photo must be under 8MB.' }, 400);
      const name = `${crypto.randomUUID()}.${m[1] === 'jpeg' ? 'jpg' : m[1]}`;
      await env.FILES.put(`listing-photos/${name}`, bytes, { httpMetadata: { contentType: `image/${m[1]}` } });
      return json({ url: `/api/public/listing-photos/${name}` }, 201);
    }
    if (path === '/api/my-listings' && method === 'PUT') {
      const b: any = await req.json().catch(() => ({}));
      const store: any = await kvGet(env, 'secondary-listings', {});
      store[user.id] = (Array.isArray(b.listings) ? b.listings : []).slice(0, 300);
      await kvSet(env, 'secondary-listings', store);
      return json({ ok: true, count: store[user.id].length });
    }
    return json({ error: 'Not ported to Workers yet.', path, see: 'CLOUDFLARE-FREE.md remaining routes' }, 501);
  } catch (err: any) {
    return json({ error: 'Server error. Please WhatsApp Mark directly.', code: err?.code || 'WORKER_ERROR' }, 500);
  }
}

export default {
  fetch: (req: Request, env: Env) => handleRequest(req, env),
  scheduled: (_event: any, env: Env, ctx: any) => { ctx.waitUntil(syncTelegramChannels(env, { force: true })); },
};
