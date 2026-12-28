// Vampiee WhatsApp bridge core — pure/testable logic, no Baileys import.
// Flow: property message -> save lead to Cloudflare EstatePulse FIRST
// (autoReplied:false) -> obey shouldAutoReply/alreadyAutoReplied -> local
// 24h claim persisted BEFORE sending -> send once -> post autoReplied:true
// to merge the claim into the same CRM lead. Send failure keeps the claim:
// never retry-duplicate. Personal chats are ignored entirely.
import fs from 'node:fs';
import path from 'node:path';

export const PROPERTY_HINT = /price|budget|buy|sell|rent|lease|viewing|visit|apartment|villa|studio|bedroom|\bbhk\b|off.?plan|project|brochure|payment plan|handover|golden visa|mortgage|invest|property|listing|available|interested|enquir|inquir|kore|chavelle|vault|arts district|globna|vincitore|derby heights|yas park|shahrukhz|missoni|maserati|sparklz|aljada|masaar|meydan|arjan|\bjvc\b|marina|downtown|business bay|yas island|saadiyat|al reem|dubai|abu dhabi|sharjah|ras al khaimah/i;

// Terms questions go to Mark personally — save the lead, never auto-reply
// with price/availability/furnished/bills/discount/payment/viewing terms.
export const TERMS_QUESTION = /how much|price|cost|available|availability|furnished|bills? included|discount|payment plan|instalment|installment|monthly|deposit|commission|when can i (view|visit)|book (a )?viewing|is it (still )?(available|free)/i;

export const JUNK_HINT = /crypto|bitcoin|forex|binary option|trading signal|casino|betting|gambling|earn (money|aed)|work from home|passive income|seo (services|agency)|buy (followers|likes)|loan (approved|offer)|credit card offer/i;

export const digits = (v) => String(v ?? '').replace(/[^0-9]/g, '');

export function budgetFromText(text) {
  const m = String(text).match(/(?:aed|budget[^\d]{0,12})\s*([\d][\d,]*\.?\d*)\s*(m|million|k)?/i)
    || String(text).match(/([\d][\d,]*\.?\d*)\s*(m|million|k)\b/i);
  if (!m) return undefined;
  let n = parseFloat(m[1].replace(/,/g, ''));
  if (!Number.isFinite(n)) return undefined;
  if (/m|million/i.test(m[2] || '')) n *= 1_000_000;
  else if (/k/i.test(m[2] || '')) n *= 1_000;
  return n >= 10_000 ? n : undefined;
}

export function buildWelcome({ name, interest, questions }) {
  const first = String(name || '').trim().split(/\s+/)[0] || 'there';
  const listing = interest || 'the property';
  const asks = (questions && questions.length ? questions.slice(0, 4) : ['budget', 'timeline', 'viewing preference'])
    .map((q, i) => `${i + 1}) ${q}`).join(', ');
  return `Hi ${first}, thanks for your enquiry about ${listing}. I have received your message and will confirm the details for you shortly. To help me assist you faster, may I know: ${asks}? — Mark, Master Dubai Realtor`;
}

export class ClaimStore {
  constructor(file) { this.file = file; this.data = { claims: {}, seen: [] }; this.load(); }
  load() {
    try { const d = JSON.parse(fs.readFileSync(this.file, 'utf8')); if (d && typeof d === 'object') this.data = { claims: d.claims || {}, seen: d.seen || [] }; } catch { /* fresh */ }
  }
  save() {
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    const tmp = `${this.file}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(this.data), { mode: 0o600 });
    fs.renameSync(tmp, this.file);
  }
  seenMessage(id) { return this.data.seen.includes(id); }
  markSeen(id) { this.data.seen = [...this.data.seen.slice(-999), id]; this.save(); }
  claimFresh(phone, now = Date.now()) {
    const last = this.data.claims[digits(phone)] || 0;
    return now - last > 24 * 60 * 60 * 1000;
  }
  claim(phone, now = Date.now()) { this.data.claims[digits(phone)] = now; this.save(); }
}

/**
 * Process one incoming 1-to-1 message.
 * deps: { postLead(payload)->json, send(phone,text), store, autoReplyEnabled, now }
 * Returns an outcome string for logging (never message content).
 */
export async function processMessage(msg, deps) {
  const { postLead, send, store, autoReplyEnabled = true, now = Date.now() } = deps;
  if (!msg || msg.fromMe || !msg.phone || !msg.text) return 'ignored-empty';
  if (store.seenMessage(msg.id)) return 'ignored-duplicate-message';
  store.markSeen(msg.id);
  const text = String(msg.text).slice(0, 4000);
  if (!PROPERTY_HINT.test(text)) return 'ignored-personal';
  const name = msg.name || `WhatsApp …${digits(msg.phone).slice(-4)}`;
  const interest = text.slice(0, 120);
  const payload = {
    name, source: 'whatsapp', contact: digits(msg.phone), whatsapp: digits(msg.phone),
    interest, budgetAED: budgetFromText(text),
    message: `[WhatsApp ${msg.at || new Date(now).toISOString()}] ${text.slice(0, 500)}`,
    autoReplied: false,
  };
  let res;
  try { res = await postLead(payload); } catch { return 'lead-save-failed'; }
  if (!res || res.ok !== true) return 'lead-save-failed';
  if (res.junk || JUNK_HINT.test(text)) return 'saved-junk-no-reply';
  if (TERMS_QUESTION.test(text)) return 'saved-terms-for-mark';
  if (!autoReplyEnabled) return 'saved-autoreply-off';
  if (res.alreadyAutoReplied || res.shouldAutoReply === false) return 'saved-already-replied-other-channel';
  if (!store.claimFresh(msg.phone, now)) return 'saved-claim-24h';
  store.claim(msg.phone, now); // claim BEFORE send — failure never retries
  const reply = buildWelcome({ name, interest, questions: res.questions });
  try { await send(digits(msg.phone), reply); } catch { return 'send-failed-claim-kept'; }
  try { await postLead({ ...payload, autoReplied: true }); } catch { /* claim already local; CRM merge next message */ }
  return 'saved-and-welcomed';
}

export async function postLeadToCloudflare(baseUrl, payload, fetchImpl = fetch) {
  const r = await fetchImpl(`${baseUrl.replace(/\/$/, '')}/api/public/offplan-enquiry`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload), signal: AbortSignal.timeout(15_000),
  });
  return r.json().catch(() => ({ ok: false }));
}
