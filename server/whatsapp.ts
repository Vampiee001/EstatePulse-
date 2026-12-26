/**
 * EstatePulse WhatsApp QR linked-device connect (Baileys, no Chromium).
 *
 * Mark explicitly chose this after being warned it is an UNOFFICIAL
 * WhatsApp Web connection: WhatsApp may restrict numbers that send bulk or
 * automated messages. Guardrails here: manual sends only from the UI,
 * strict rate limits, welcome auto-reply OFF by default (acknowledgement
 * template only, once per contact per 24h, only if the user enables it).
 *
 * Per-user isolation: auth state + conversations + settings live under
 * DATA_DIR/whatsapp/<userId>/ (persistent disk on Render, gitignored via
 * data/). Auth state is never returned by any API and message content is
 * never logged. Sockets are created lazily — only when a user taps Connect,
 * or on restart for users who already linked (capped, for 512MB instances).
 */
import express from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import QRCode from 'qrcode';
import { requireAuth } from './accounts';
import { qualifyLead, buildAutoReply, detectJunkLead } from './leadflow';
import { autoSheetSync } from './crm';
import { DATA_DIR, readJsonStore, writeJsonStore, cleanupWhatsAppSessions } from './storage';

const WA_ROOT = path.join(DATA_DIR, 'whatsapp');
const MAX_SESSIONS = Number(process.env.WHATSAPP_MAX_SESSIONS) || 5;
const MAX_MESSAGES_PER_USER = 500;

type WaStatus = 'disconnected' | 'connecting' | 'qr' | 'connected';

interface WaMessage {
  id: string; phone: string; name?: string; fromMe: boolean;
  text: string; at: string;
}
interface WaSettings { autoReplyEnabled: boolean; autoReplyTemplate: string; autoRepliedAt?: Record<string, number> }
const DEFAULT_TEMPLATE =
  'Hi {name}, thanks for your enquiry about {listing}. I have received your message and will confirm the details for you shortly. To help me assist you faster, may I know: {questions} — Mark, Master Dubai Realtor';

interface Session {
  userId: string;
  sock: any | null;
  status: WaStatus;
  qrDataUrl: string | null;
  qrAt: number;
  phone: string | null;
  name: string | null;
  lastError: string | null;
  reconnects: number;
  reconnectTimer: NodeJS.Timeout | null;
  starting: boolean;
  sendTimes: number[];
  autoRepliedAt: Record<string, number>;
}

const sessions = new Map<string, Session>();

const userDir = (userId: string) => path.join(WA_ROOT, userId.replace(/[^a-zA-Z0-9_-]/g, ''));
const authDir = (userId: string) => path.join(userDir(userId), 'auth');
const digits = (v: unknown) => String(v ?? '').replace(/[^0-9]/g, '');

function readJson<T>(file: string, fallback: T): T {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')) as T; } catch { return fallback; }
}
function writeJson(file: string, value: unknown) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(value, null, 2), { mode: 0o600 });
  fs.renameSync(tmp, file);
}
const loadSettings = (userId: string): WaSettings => ({
  autoReplyEnabled: false, autoReplyTemplate: DEFAULT_TEMPLATE,
  ...readJson<Partial<WaSettings>>(path.join(userDir(userId), 'settings.json'), {}),
});
const loadMessages = (userId: string): WaMessage[] => {
  const m = readJson<WaMessage[]>(path.join(userDir(userId), 'conversations.json'), []);
  return Array.isArray(m) ? m : [];
};
function appendMessage(userId: string, msg: WaMessage) {
  const all = loadMessages(userId);
  if (all.some((m) => m.id === msg.id)) return false;
  all.push(msg);
  writeJson(path.join(userDir(userId), 'conversations.json'), all.slice(-MAX_MESSAGES_PER_USER));
  return true;
}

const PROPERTY_HINT = /price|budget|buy|sell|rent|lease|viewing|visit|apartment|villa|studio|bedroom|\bbhk\b|off.?plan|project|brochure|payment plan|handover|golden visa|mortgage|invest|property|listing|available|interested|enquir|inquir|arts district|globna|vincitore|derby heights|yas park|shahrukhz|missoni|maserati|meydan|arjan|\bjvc\b|marina|downtown|business bay|yas island|saadiyat|al reem|world islands|dubai|abu dhabi|sharjah|ras al khaimah/i;

function budgetFromText(text: string): number | undefined {
  const m = text.match(/(?:aed|budget[^\d]{0,12})\s*([\d][\d,]*\.?\d*)\s*(m|million|k)?/i)
    || text.match(/([\d][\d,]*\.?\d*)\s*(m|million|k)\b/i);
  if (!m) return undefined;
  let n = parseFloat(m[1].replace(/,/g, ''));
  if (!Number.isFinite(n)) return undefined;
  if (/m|million/i.test(m[2] || '')) n *= 1_000_000;
  else if (/k/i.test(m[2] || '')) n *= 1_000;
  return n >= 10_000 ? n : undefined;
}

/**
 * Push an incoming WhatsApp enquiry into the owner's CRM Pipeline.
 * Existing lead (phone match) is always updated; a brand-new contact only
 * becomes a lead when the message looks property-related, so personal
 * chats do not pollute the Pipeline. Returns true if a lead was touched.
 */
export function upsertWhatsAppLead(userId: string, msg: WaMessage): boolean {
  if (msg.fromMe || !msg.phone || !msg.text) return false;
  const crm = readJsonStore<any>('crm', { leads: [], units: [] });
  if (!Array.isArray(crm.leads)) crm.leads = [];
  const tail = msg.phone.slice(-9);
  const existing = crm.leads.find((l: any) => l.userId === userId
    && (l.sourceKey === `whatsapp:${msg.phone}`
      || (tail.length === 9 && digits(l.whatsapp || l.contact).slice(-9) === tail)));
  const junkReason = detectJunkLead({ name: msg.name, whatsapp: msg.phone, message: msg.text });
  if (!existing && !junkReason && !PROPERTY_HINT.test(msg.text)) return false;
  const now = new Date().toISOString();
  const budgetAED = budgetFromText(msg.text) || existing?.budgetAED;
  const name = existing?.name || msg.name || `WhatsApp …${msg.phone.slice(-4)}`;
  const interest = existing?.interest || msg.text.slice(0, 120);
  const q = qualifyLead({ name, whatsapp: msg.phone, budgetAED, interest });
  const rank = { cold: 0, warm: 1, hot: 2 } as const;
  const priority = existing?.priority && rank[existing.priority as keyof typeof rank] > rank[q.priority]
    ? existing.priority : q.priority;
  const note = `[WhatsApp ${msg.at.slice(0, 16).replace('T', ' ')}] ${msg.text.slice(0, 500)}`;
  const notes = [existing?.notes, note].filter(Boolean).join('\n').slice(-4000);
  const followUp = new Date(Date.now() + (priority === 'hot' ? 0 : 86400000)).toISOString().slice(0, 10);
  if (existing) {
    Object.assign(existing, {
      name, contact: existing.contact || msg.phone, whatsapp: msg.phone,
      channels: [...new Set([...(existing.channels || []), existing.source, 'whatsapp'].filter(Boolean))],
      budgetAED, interest, notes, priority, updatedAt: now,
      nextFollowUp: existing.nextFollowUp && existing.nextFollowUp > followUp ? existing.nextFollowUp : followUp,
    });
    delete existing.readAt; // surface as unread/new activity in Pipeline
  } else {
    crm.leads.push({
      id: crypto.randomUUID(), userId, name, contact: msg.phone, whatsapp: msg.phone,
      budgetAED, interest, source: 'whatsapp', channels: ['whatsapp'], sourceKey: `whatsapp:${msg.phone}`,
      status: junkReason ? 'junk' : 'new', junkReason: junkReason || undefined,
      junkedAt: junkReason ? now : undefined, readAt: junkReason ? now : undefined,
      priority: junkReason ? 'cold' : priority, nextFollowUp: junkReason ? undefined : followUp,
      notes: `${note}\nQualification: ${q.priority.toUpperCase()} (${q.score}/100)\nKnown: ${q.known.join('; ') || '—'}\nMissing: ${q.missing.join('; ') || '—'}`,
      createdAt: now, updatedAt: now,
    });
  }
  writeJsonStore('crm', crm);
  const saved = existing || crm.leads[crm.leads.length - 1];
  if (saved && saved.status !== 'junk') autoSheetSync(userId, saved.id);
  return true;
}
function hasLinkedSession(userId: string): boolean {
  try {
    const creds = readJson<any>(path.join(authDir(userId), 'creds.json'), null);
    return Boolean(creds?.registered || creds?.me?.id);
  } catch { return false; }
}

function getSession(userId: string): Session {
  let s = sessions.get(userId);
  if (!s) {
    s = { userId, sock: null, status: 'disconnected', qrDataUrl: null, qrAt: 0,
      phone: null, name: null, lastError: null, reconnects: 0,
      reconnectTimer: null, starting: false, sendTimes: [], autoRepliedAt: {} };
    sessions.set(userId, s);
  }
  return s;
}

const silentLogger: any = {
  level: 'silent', child: () => silentLogger,
  trace() {}, debug() {}, info() {}, warn() {}, error() {}, fatal() {},
};

async function startSocket(userId: string): Promise<Session> {
  const s = getSession(userId);
  if (s.sock || s.starting) return s;
  const active = [...sessions.values()].filter((x) => x.sock || x.starting).length;
  if (active >= MAX_SESSIONS) {
    s.lastError = `Server WhatsApp session limit reached (${MAX_SESSIONS}). Disconnect another account first.`;
    return s;
  }
  s.starting = true;
  s.status = 'connecting';
  s.lastError = null;
  try {
    // Dynamic import: Baileys only loads when someone actually connects.
    const baileys: any = await import('@whiskeysockets/baileys');
    const makeWASocket = baileys.default;
    fs.mkdirSync(authDir(userId), { recursive: true });
    const { state, saveCreds } = await baileys.useMultiFileAuthState(authDir(userId));
    let version: number[] | undefined;
    try {
      version = await Promise.race([
        baileys.fetchLatestBaileysVersion().then((v: any) => v.version),
        new Promise<undefined>((r) => setTimeout(() => r(undefined), 5000)),
      ]);
    } catch { /* bundled default */ }
    const sock = makeWASocket({
      auth: state, version, logger: silentLogger,
      browser: ['EstatePulse', 'Chrome', '1.0.0'],
      syncFullHistory: false, markOnlineOnConnect: false,
      generateHighQualityLinkPreview: false, connectTimeoutMs: 30_000,
    });
    s.sock = sock;
    sock.ev.on('creds.update', saveCreds);

    sock.ev.on('connection.update', async (update: any) => {
      const { connection, lastDisconnect, qr } = update ?? {};
      if (qr) {
        s.status = 'qr'; s.qrAt = Date.now();
        try { s.qrDataUrl = await QRCode.toDataURL(qr, { width: 320, margin: 2 }); }
        catch { s.qrDataUrl = null; }
      }
      if (connection === 'open') {
        s.status = 'connected'; s.qrDataUrl = null; s.reconnects = 0; s.lastError = null;
        s.phone = digits(String(sock.user?.id || '').split('@')[0].split(':')[0]) || null;
        s.name = sock.user?.name || null;
        console.log('[whatsapp] session connected for a user');
      }
      if (connection === 'close') {
        const code = lastDisconnect?.error?.output?.statusCode;
        const loggedOut = code === baileys.DisconnectReason?.loggedOut || code === 401;
        s.sock = null; s.qrDataUrl = null; s.phone = null;
        if (loggedOut) {
          s.status = 'disconnected';
          s.lastError = 'WhatsApp logged this device out. Tap Connect and scan again.';
          fs.rmSync(authDir(userId), { recursive: true, force: true });
        } else if (s.reconnects >= 10) {
          s.status = 'disconnected';
          s.lastError = 'WhatsApp connection kept failing. Tap Connect to try again.';
        } else {
          s.status = 'connecting';
          s.lastError = 'Connection interrupted — reconnecting automatically…';
          s.reconnects += 1;
          const delay = Math.min(60_000, 3_000 * 2 ** Math.min(s.reconnects, 4));
          if (s.reconnectTimer) clearTimeout(s.reconnectTimer);
          s.reconnectTimer = setTimeout(() => { startSocket(userId).catch(() => {}); }, delay);
        }
      }
    });

    sock.ev.on('messages.upsert', async ({ messages, type }: any) => {
      if (type !== 'notify' || !Array.isArray(messages)) return;
      for (const m of messages) {
        try {
          const jid: string = m?.key?.remoteJid || '';
          if (!jid.endsWith('@s.whatsapp.net')) continue; // 1-to-1 only, no groups/status
          const phone = digits(jid.split('@')[0]);
          const text: string =
            m?.message?.conversation ||
            m?.message?.extendedTextMessage?.text ||
            m?.message?.imageMessage?.caption ||
            m?.message?.videoMessage?.caption || '';
          if (!phone || !text) continue;
          const fromMe = Boolean(m?.key?.fromMe);
          const waMsg: WaMessage = {
            id: String(m?.key?.id || `${phone}-${m?.messageTimestamp || Date.now()}`),
            phone, name: m?.pushName || undefined, fromMe,
            text: String(text).slice(0, 4000),
            at: new Date(Number(m?.messageTimestamp || Date.now() / 1000) * 1000).toISOString(),
          };
          const isNewMessage = appendMessage(userId, waMsg);
          // Lead flow: incoming property enquiry -> CRM Pipeline (deduped
          // by phone). Only once per message id, never for Mark's own sends.
          if (isNewMessage && !fromMe) {
            try { upsertWhatsAppLead(userId, waMsg); } catch { /* never crash socket */ }
          }
          // Synced welcome acknowledgement: OFF by default (Mark enables in
          // WhatsApp tab after QR scan), same template/qualification as
          // Marketplace/Instagram/Messenger/Gmail/Outlook, once per contact
          // per 24h, persisted across restarts, suppressed if this lead was
          // already auto-replied on another channel for the same interest.
          const settings = loadSettings(userId);
          if (isNewMessage && !fromMe && settings.autoReplyEnabled && s.status === 'connected'
              && (PROPERTY_HINT.test(text) || leadForPhone(userId, phone).leadId)) {
            const persisted = settings.autoRepliedAt || {};
            const last = Math.max(s.autoRepliedAt[phone] || 0, persisted[phone] || 0);
            const crm = readJsonStore<any>('crm', { leads: [] });
            const tail = phone.slice(-9);
            const lead = (crm.leads || []).find((l: any) => l.userId === userId
              && digits(l.whatsapp || l.contact).slice(-9) === tail && tail.length === 9);
            const alreadyOtherChannel = Boolean(lead?.autoRepliedAt && lead.autoReplyChannel
              && lead.autoReplyChannel !== 'whatsapp'
              && Date.now() - Date.parse(lead.autoRepliedAt) < 24 * 60 * 60 * 1000);
            if (!alreadyOtherChannel && Date.now() - last > 24 * 60 * 60 * 1000) {
              const claimAt = Date.now();
              s.autoRepliedAt[phone] = claimAt;
              writeJson(path.join(userDir(userId), 'settings.json'),
                { ...settings, autoRepliedAt: { ...persisted, [phone]: claimAt } });
              const budgetAED = budgetFromText(text) || lead?.budgetAED;
              const reply = buildAutoReply(
                { name: lead?.name || waMsg.name || 'there', whatsapp: phone, budgetAED,
                  interest: lead?.interest || text.slice(0, 120) },
                (settings.autoReplyTemplate || DEFAULT_TEMPLATE).slice(0, 1000)).slice(0, 1000);
              setTimeout(async () => {
                try {
                  await sock.sendMessage(jid, { text: reply });
                  appendMessage(userId, { id: `auto-${Date.now()}`, phone, fromMe: true,
                    text: reply, at: new Date().toISOString() });
                  if (lead) {
                    lead.autoRepliedAt = new Date().toISOString();
                    lead.autoReplyChannel = 'whatsapp';
                    lead.autoReplyInterest = lead.interest;
                    lead.channels = [...new Set([...(lead.channels || []), lead.source, 'whatsapp'].filter(Boolean))];
                    lead.notes = [lead.notes, '[whatsapp] Auto-reply sent (synced template)'].filter(Boolean).join('\n').slice(-6000);
                    writeJsonStore('crm', crm);
                  }
                } catch { /* claim stays recorded: never retry-duplicate */ }
              }, 2000);
            }
          }
        } catch { /* ignore malformed message */ }
      }
    });
  } catch (err: any) {
    s.sock = null; s.status = 'disconnected';
    s.lastError = 'Could not start WhatsApp connection. Please try Connect again.';
    console.warn('[whatsapp] start failed:', err?.message || 'unknown');
  } finally {
    s.starting = false;
  }
  return s;
}

async function disconnect(userId: string, wipe: boolean) {
  const s = getSession(userId);
  if (s.reconnectTimer) clearTimeout(s.reconnectTimer);
  try { if (wipe && s.sock) await s.sock.logout(); } catch { /* already gone */ }
  try { s.sock?.end?.(undefined); } catch { /* noop */ }
  s.sock = null; s.status = 'disconnected'; s.qrDataUrl = null; s.phone = null; s.name = null;
  if (wipe) fs.rmSync(authDir(userId), { recursive: true, force: true });
}

/** On restart, reconnect only users who already linked (capped). */
export function initWhatsApp() {
  // Bounded stale-session cleanup (never creds.json) so auth state cannot
  // silently fill the disk again; runs on boot, capped per run.
  try { const c = cleanupWhatsAppSessions(); if (c.deleted) console.log(`[whatsapp] cleaned ${c.deleted} stale session files (${c.freedBytes} bytes)`); } catch { /* never block start */ }
  try {
    if (!fs.existsSync(WA_ROOT)) return;
    const userIds = fs.readdirSync(WA_ROOT)
      .filter((d) => hasLinkedSession(d)).slice(0, MAX_SESSIONS);
    for (const userId of userIds) startSocket(userId).catch(() => {});
    if (userIds.length) console.log(`[whatsapp] reconnecting ${userIds.length} linked session(s)`);
  } catch { /* WhatsApp must never block server start */ }
}

function statusPayload(s: Session) {
  return {
    status: s.status,
    connected: s.status === 'connected',
    phone: s.phone, name: s.name,
    hasLinkedSession: hasLinkedSession(s.userId),
    qr: s.status === 'qr' ? s.qrDataUrl : null,
    qrAgeSeconds: s.qrAt ? Math.round((Date.now() - s.qrAt) / 1000) : null,
    lastError: s.lastError,
    settings: (({ autoRepliedAt: _claims, ...rest }) => rest)(loadSettings(s.userId)),
  };
}

/** Match a phone to a CRM lead (last-9-digits match) for display linking. */
function leadForPhone(userId: string, phone: string) {
  try {
    const crm = readJsonStore<any>('crm', { leads: [] });
    const tail = phone.slice(-9);
    const lead = (crm.leads || []).find((l: any) =>
      l.userId === userId && digits(l.whatsapp || l.contact).slice(-9) === tail && tail.length === 9);
    return lead ? { leadId: lead.id, leadName: lead.name } : {};
  } catch { return {}; }
}

export function registerWhatsAppRoutes(app: express.Express) {
  const router = express.Router();
  // Scope auth to WhatsApp routes only — a bare router.use(requireAuth)
  // mounted on /api would shadow public routes registered later (/api/health).
  router.use('/whatsapp', requireAuth);

  router.get('/whatsapp/status', (req, res) => {
    res.json(statusPayload(getSession(req.user!.id)));
  });

  router.post('/whatsapp/connect', async (req, res) => {
    getSession(req.user!.id).reconnects = 0;
    const s = await startSocket(req.user!.id);
    // Give Baileys a moment to emit the first QR so the UI can show it now.
    for (let i = 0; i < 20 && s.status === 'connecting' && !s.qrDataUrl; i++)
      await new Promise((r) => setTimeout(r, 250));
    res.json(statusPayload(s));
  });

  router.post('/whatsapp/disconnect', async (req, res) => {
    await disconnect(req.user!.id, true);
    res.json(statusPayload(getSession(req.user!.id)));
  });

  router.get('/whatsapp/conversations', (req, res) => {
    const userId = req.user!.id;
    const byPhone = new Map<string, WaMessage[]>();
    for (const m of loadMessages(userId)) {
      if (!byPhone.has(m.phone)) byPhone.set(m.phone, []);
      byPhone.get(m.phone)!.push(m);
    }
    const conversations = [...byPhone.entries()].map(([phone, msgs]) => ({
      phone,
      name: [...msgs].reverse().find((m) => m.name)?.name || null,
      ...leadForPhone(userId, phone),
      lastMessage: msgs[msgs.length - 1],
      messages: msgs.slice(-50),
    })).sort((a, b) => b.lastMessage.at.localeCompare(a.lastMessage.at));
    res.json({ conversations });
  });

  router.post('/whatsapp/send', async (req, res) => {
    const userId = req.user!.id;
    const s = getSession(userId);
    const phone = digits(req.body?.phone);
    const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
    if (phone.length < 7 || phone.length > 15)
      return res.status(400).json({ error: 'Enter a valid phone number with country code.' });
    if (!text || text.length > 1000)
      return res.status(400).json({ error: 'Message must be 1–1000 characters.' });
    if (s.status !== 'connected' || !s.sock)
      return res.status(409).json({ error: 'WhatsApp is not connected. Scan the QR code first.' });
    // Manual-send rate limit: 1 per 3s, max 30/hour. No bulk sending.
    const now = Date.now();
    s.sendTimes = s.sendTimes.filter((t) => now - t < 60 * 60 * 1000);
    if (s.sendTimes.length && now - s.sendTimes[s.sendTimes.length - 1] < 3000)
      return res.status(429).json({ error: 'Please wait a few seconds between WhatsApp messages.' });
    if (s.sendTimes.length >= 30)
      return res.status(429).json({ error: 'Hourly WhatsApp send limit reached (30). This protects your number.' });
    try {
      const jid = `${phone}@s.whatsapp.net`;
      const [check] = await s.sock.onWhatsApp(jid).catch(() => [null]);
      if (check && check.exists === false)
        return res.status(400).json({ error: 'That number does not appear to be on WhatsApp.' });
      const sent = await s.sock.sendMessage(jid, { text });
      s.sendTimes.push(now);
      appendMessage(userId, {
        id: String(sent?.key?.id || `manual-${now}`), phone, fromMe: true,
        text, at: new Date().toISOString(),
      });
      res.json({ ok: true, phone });
    } catch {
      res.status(502).json({ error: 'WhatsApp could not send that message. Check connection and try again.' });
    }
  });

  router.put('/whatsapp/settings', (req, res) => {
    const userId = req.user!.id;
    const current = loadSettings(userId);
    const next: WaSettings = {
      autoReplyEnabled: typeof req.body?.autoReplyEnabled === 'boolean'
        ? req.body.autoReplyEnabled : current.autoReplyEnabled,
      autoReplyTemplate: typeof req.body?.autoReplyTemplate === 'string' && req.body.autoReplyTemplate.trim()
        ? req.body.autoReplyTemplate.trim().slice(0, 1000) : current.autoReplyTemplate,
      // Preserve per-contact auto-reply claims: wiping them on a settings
      // save would allow a duplicate welcome reply within 24h.
      autoRepliedAt: current.autoRepliedAt,
    };
    writeJson(path.join(userDir(userId), 'settings.json'), next);
    const { autoRepliedAt: _claims, ...publicSettings } = next;
    res.json({ settings: publicSettings });
  });

  app.use('/api', router);
}
