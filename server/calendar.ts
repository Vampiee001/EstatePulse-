/**
 * EstatePulse Calendar + public booking (/book/mark).
 * Mark sets availability; clients request Meeting / Site Visit / Zoom.
 * Bookings are requests until Mark approves. Pending + confirmed bookings
 * block their slot (plus buffer) — no double booking. Each public booking
 * also creates/updates a Pipeline lead for the owner account.
 * Times are Asia/Dubai (UTC+4, no DST). Stored DATA_DIR/calendar.json.
 */
import express from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { requireAuth, requireSubscription } from './accounts';

const DATA_DIR = process.env.DATA_DIR || path.resolve(process.cwd(), 'data');
const FILE = path.join(DATA_DIR, 'calendar.json');
const CRM_FILE = path.join(DATA_DIR, 'crm.json');

export interface CalendarSettings {
  enabled: boolean; days: number[]; startTime: string; endTime: string;
  slotMins: number; bufferMins: number; timezone: 'Asia/Dubai';
}
export interface Booking {
  id: string; userId: string; type: 'meeting' | 'site-visit' | 'zoom';
  date: string; time: string; durationMins: number;
  name: string; whatsapp: string; project?: string; notes?: string;
  status: 'pending' | 'confirmed' | 'declined' | 'cancelled';
  source: 'public' | 'manual'; leadId?: string;
  createdAt: string; updatedAt: string;
}
interface Store { settings: Record<string, CalendarSettings>; bookings: Booking[] }
export const DEFAULT_SETTINGS: CalendarSettings = {
  enabled: true, days: [1, 2, 3, 4, 5, 6], startTime: '10:00', endTime: '19:00',
  slotMins: 30, bufferMins: 15, timezone: 'Asia/Dubai',
};
function load(): Store {
  try { const p = JSON.parse(fs.readFileSync(FILE, 'utf8')); return { settings: p.settings || {}, bookings: Array.isArray(p.bookings) ? p.bookings : [] }; }
  catch { return { settings: {}, bookings: [] }; }
}
function save(s: Store) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = `${FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(s, null, 2), { mode: 0o600 });
  fs.renameSync(tmp, FILE);
}
const str = (v: unknown, max = 300) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : undefined);
const TYPE_LABEL: Record<Booking['type'], string> = { meeting: 'Meeting', 'site-visit': 'Site Visit', zoom: 'Zoom Meeting' };

/** Dubai wall time -> epoch ms (UTC+4). */
export function dubaiMs(date: string, time: string): number {
  const [y, m, d] = date.split('-').map(Number);
  const [hh, mm] = time.split(':').map(Number);
  return Date.UTC(y, m - 1, d, hh - 4, mm);
}
const mins = (t: string) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
const hhmm = (total: number) => `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
const validDate = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(d));
const validTime = (t: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t);

function sanitizeSettings(b: any): CalendarSettings | null {
  const days: number[] = Array.isArray(b?.days) ? [...new Set<number>(b.days.map(Number).filter((d: number) => d >= 0 && d <= 6))] : [...DEFAULT_SETTINGS.days];
  const startTime = validTime(b?.startTime) ? b.startTime : DEFAULT_SETTINGS.startTime;
  const endTime = validTime(b?.endTime) ? b.endTime : DEFAULT_SETTINGS.endTime;
  const slotMins = [15, 30, 45, 60, 90].includes(Number(b?.slotMins)) ? Number(b.slotMins) : 30;
  const bufferMins = [0, 5, 10, 15, 30].includes(Number(b?.bufferMins)) ? Number(b.bufferMins) : 15;
  if (!days.length || mins(endTime) - mins(startTime) < slotMins) return null;
  return { enabled: b?.enabled !== false, days: days.sort(), startTime, endTime, slotMins, bufferMins, timezone: 'Asia/Dubai' };
}
function overlaps(store: Store, userId: string, date: string, time: string, duration: number, buffer: number, excludeId?: string) {
  const start = dubaiMs(date, time) - buffer * 60000;
  const end = dubaiMs(date, time) + (duration + buffer) * 60000;
  return store.bookings.some((bk) => bk.userId === userId && bk.id !== excludeId &&
    (bk.status === 'pending' || bk.status === 'confirmed') &&
    dubaiMs(bk.date, bk.time) < end && start < dubaiMs(bk.date, bk.time) + bk.durationMins * 60000);
}
export function slotsFor(store: Store, userId: string, settings: CalendarSettings, date: string) {
  if (!settings.enabled || !validDate(date)) return [];
  const dow = new Date(`${date}T12:00:00Z`).getUTCDay();
  if (!settings.days.includes(dow)) return [];
  const out: string[] = [];
  for (let t = mins(settings.startTime); t + settings.slotMins <= mins(settings.endTime); t += settings.slotMins) {
    const time = hhmm(t);
    if (dubaiMs(date, time) <= Date.now()) continue;
    if (!overlaps(store, userId, date, time, settings.slotMins, settings.bufferMins)) out.push(time);
  }
  return out;
}
function ownerId(): string | undefined {
  const email = (process.env.LEAD_INTAKE_OWNER_EMAIL || '').toLowerCase();
  if (!email) return undefined;
  try {
    const users = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'users.json'), 'utf8'));
    return (Array.isArray(users) ? users : []).find((u: any) => String(u.email).toLowerCase() === email)?.id;
  } catch { return undefined; }
}
function upsertLead(bk: Booking) {
  try {
    let crm: any = { leads: [], units: [] };
    try { crm = JSON.parse(fs.readFileSync(CRM_FILE, 'utf8')); } catch { /* first lead */ }
    crm.leads = Array.isArray(crm.leads) ? crm.leads : [];
    const sourceKey = 'booking:' + crypto.createHash('sha256')
      .update(bk.whatsapp.replace(/\D/g, '') + '|' + (bk.project || bk.type).toLowerCase()).digest('hex').slice(0, 32);
    const now = new Date().toISOString();
    const note = `Booking request: ${TYPE_LABEL[bk.type]} on ${bk.date} at ${bk.time} (Asia/Dubai)${bk.project ? ` — ${bk.project}` : ''}. Status: ${bk.status}.${bk.notes ? `\nClient note: ${bk.notes}` : ''}`;
    const existing = crm.leads.find((l: any) => l.userId === bk.userId && l.sourceKey === sourceKey);
    if (existing) {
      existing.name = bk.name; existing.contact = bk.whatsapp; existing.whatsapp = bk.whatsapp;
      existing.interest = bk.project || TYPE_LABEL[bk.type]; existing.status = 'viewing';
      existing.viewingIntent = `${bk.date} ${bk.time}`; existing.nextFollowUp = bk.date;
      existing.notes = `${note}\n---\n${existing.notes || ''}`.slice(0, 4000); existing.updatedAt = now;
      bk.leadId = existing.id;
    } else {
      bk.leadId = crypto.randomUUID();
      crm.leads.push({
        id: bk.leadId, userId: bk.userId, name: bk.name, contact: bk.whatsapp, whatsapp: bk.whatsapp,
        interest: bk.project || TYPE_LABEL[bk.type], source: 'booking-page', sourceKey,
        status: 'viewing', priority: 'warm', viewingIntent: `${bk.date} ${bk.time}`,
        nextFollowUp: bk.date, notes: note, createdAt: now, updatedAt: now,
      });
    }
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmp = `${CRM_FILE}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(crm, null, 2), { mode: 0o600 });
    fs.renameSync(tmp, CRM_FILE);
  } catch { /* booking still saved even if CRM write fails */ }
}
const pub = ({ userId, ...rest }: Booking) => rest;
function ics(bk: Booking) {
  const fmt = (ms: number) => new Date(ms).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const start = dubaiMs(bk.date, bk.time);
  const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//EstatePulse//Booking//EN', 'BEGIN:VEVENT',
    `UID:${bk.id}@estatepulse`, `DTSTAMP:${fmt(Date.now())}`, `DTSTART:${fmt(start)}`, `DTEND:${fmt(start + bk.durationMins * 60000)}`,
    `SUMMARY:${esc(`${TYPE_LABEL[bk.type]} with Mark Stephen, Master Dubai Realtor${bk.project ? ` — ${bk.project}` : ''}`)}`,
    `DESCRIPTION:${esc(`Booking ${bk.status}. Client: ${bk.name}. WhatsApp: ${bk.whatsapp}. Time zone: Asia/Dubai.${bk.type === 'zoom' ? ' Zoom link to be shared by Mark on WhatsApp.' : ''}`)}`,
    bk.type === 'zoom' ? 'LOCATION:Zoom (link on WhatsApp)' : 'LOCATION:To be confirmed on WhatsApp',
    'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
}
export const confirmationText = (bk: Booking) =>
  `Hi ${bk.name.split(/\s+/)[0]}, your ${TYPE_LABEL[bk.type]} request${bk.project ? ` for ${bk.project}` : ''} on ${bk.date} at ${bk.time} (Dubai time) is ${bk.status === 'confirmed' ? 'confirmed' : 'received — I will confirm shortly'}. — Mark, Master Dubai Realtor`;

export function registerCalendarRoutes(app: express.Express) {
  const auth = [requireAuth, requireSubscription(false)] as const;
  const hits = new Map<string, number[]>();

  // Public booking page data (Mark only).
  app.get('/api/public/booking/mark', (req, res) => {
    const uid = ownerId();
    if (!uid) return res.status(503).json({ error: 'Booking is not configured yet. Please WhatsApp Mark directly.' });
    const store = load();
    const settings = store.settings[uid] || DEFAULT_SETTINGS;
    const date = str(req.query.date, 10) || '';
    res.json({
      agent: { name: 'Mark Stephen', title: 'Master Dubai Realtor · Broker', whatsapp: '+971585538382' },
      settings: { enabled: settings.enabled, days: settings.days, startTime: settings.startTime, endTime: settings.endTime, slotMins: settings.slotMins, timezone: settings.timezone },
      date, slots: date ? slotsFor(store, uid, settings, date) : [],
    });
  });
  app.post('/api/public/booking/mark', (req, res) => {
    if (Number(req.header('content-length') || 0) > 8192) return res.status(413).json({ error: 'Request too large.' });
    const ip = req.ip || 'unknown'; const nowMs = Date.now();
    const recent = (hits.get(ip) || []).filter((t) => nowMs - t < 60_000);
    if (recent.length >= 5) return res.status(429).json({ error: 'Too many requests. Please try again shortly.' });
    recent.push(nowMs); hits.set(ip, recent);
    const b = req.body ?? {};
    if (str(b.website, 100)) return res.json({ ok: true }); // honeypot
    const uid = ownerId();
    if (!uid) return res.status(503).json({ error: 'Booking is not configured yet. Please WhatsApp Mark directly.' });
    const store = load();
    const settings = store.settings[uid] || DEFAULT_SETTINGS;
    if (!settings.enabled) return res.status(503).json({ error: 'Online booking is paused. Please WhatsApp Mark directly.' });
    const type = (['meeting', 'site-visit', 'zoom'].includes(b.type) ? b.type : 'meeting') as Booking['type'];
    const date = str(b.date, 10) || ''; const time = str(b.time, 5) || '';
    const name = str(b.name, 120); const whatsapp = str(b.whatsapp, 40);
    if (!name) return res.status(400).json({ error: 'Please enter your name.' });
    if (!whatsapp || whatsapp.replace(/\D/g, '').length < 7) return res.status(400).json({ error: 'Please enter a valid WhatsApp number with country code.' });
    if (!validDate(date) || !validTime(time) || !slotsFor(store, uid, settings, date).includes(time))
      return res.status(409).json({ error: 'That time is no longer available. Please pick another slot.' });
    const now = new Date().toISOString();
    const bk: Booking = {
      id: crypto.randomUUID(), userId: uid, type, date, time, durationMins: settings.slotMins,
      name, whatsapp, project: str(b.project, 200), notes: str(b.notes, 1000),
      status: 'pending', source: 'public', createdAt: now, updatedAt: now,
    };
    upsertLead(bk);
    store.bookings.push(bk); save(store);
    res.status(201).json({ ok: true, booking: pub(bk), confirmation: confirmationText(bk), icsUrl: `/api/public/booking/mark/${bk.id}/ics` });
  });
  app.get('/api/public/booking/mark/:id/ics', (req, res) => {
    const bk = load().bookings.find((x) => x.id === req.params.id);
    if (!bk) return res.status(404).end();
    res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="estatepulse-booking.ics"');
    res.send(ics(bk));
  });

  // Mark's calendar.
  app.get('/api/calendar', ...auth, (req, res) => {
    const store = load(); const uid = req.user!.id;
    const bookings = store.bookings.filter((b) => b.userId === uid)
      .sort((a, b) => dubaiMs(a.date, a.time) - dubaiMs(b.date, b.time)).map(pub);
    const nowMs = Date.now();
    const reminders = bookings.filter((b) => (b.status === 'pending' || b.status === 'confirmed') &&
      dubaiMs(b.date, b.time) > nowMs && dubaiMs(b.date, b.time) - nowMs < 48 * 3600_000)
      .map((b) => ({ ...b, confirmation: confirmationText(b as Booking) }));
    res.json({ settings: store.settings[uid] || DEFAULT_SETTINGS, bookings, reminders });
  });
  app.put('/api/calendar/settings', ...auth, (req, res) => {
    const settings = sanitizeSettings(req.body);
    if (!settings) return res.status(400).json({ error: 'Pick at least one day and an end time after the start time.' });
    const store = load(); store.settings[req.user!.id] = settings; save(store);
    res.json({ settings });
  });
  app.patch('/api/calendar/bookings/:id', ...auth, (req, res) => {
    const store = load(); const uid = req.user!.id;
    const bk = store.bookings.find((x) => x.id === req.params.id && x.userId === uid);
    if (!bk) return res.status(404).json({ error: 'Booking not found.' });
    const settings = store.settings[uid] || DEFAULT_SETTINGS;
    const date = str(req.body?.date, 10) || bk.date;
    const time = str(req.body?.time, 5) || bk.time;
    if (date !== bk.date || time !== bk.time) {
      if (!validDate(date) || !validTime(time) || dubaiMs(date, time) <= Date.now())
        return res.status(400).json({ error: 'Pick a future date and time.' });
      if (overlaps(store, uid, date, time, bk.durationMins, settings.bufferMins, bk.id))
        return res.status(409).json({ error: 'That time overlaps another booking. Pick another slot.' });
      bk.date = date; bk.time = time;
    }
    if (['pending', 'confirmed', 'declined', 'cancelled'].includes(req.body?.status)) bk.status = req.body.status;
    bk.updatedAt = new Date().toISOString();
    save(store);
    res.json({ booking: pub(bk), confirmation: confirmationText(bk), icsUrl: `/api/public/booking/mark/${bk.id}/ics` });
  });
}
