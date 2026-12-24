/**
 * Off-plan lead flow: qualification scoring, auto-reply template generation,
 * and developer-submission summaries. Pure helpers — no message sending,
 * no external calls. Mark's flow: boost -> generate -> qualify ->
 * auto-reply (template only) -> submit qualified leads to developer.
 */
export type Priority = 'hot' | 'warm' | 'cold';

export interface QualifiableLead {
  name: string; contact?: string; whatsapp?: string; budgetAED?: number;
  area?: string; beds?: number; interest?: string; timeline?: string;
  finance?: string; buyerType?: string; viewingIntent?: string;
  // Separate off-plan qualification (portal enquiries)
  source?: string; downPayment?: string; paymentPlan?: string;
  handoverTimeline?: string; goldenVisa?: string; bookingTimeline?: string;
}
export interface Qualification {
  score: number; priority: Priority; known: string[]; missing: string[];
}

const hasPhone = (l: QualifiableLead) => /\d{7,}/.test(`${l.whatsapp || ''} ${l.contact || ''}`);

/** Separate off-plan qualification: down payment + booking readiness matter
 * most; mortgage is capped at 50% LTV during construction, so finance route
 * is scored on clarity, not on mortgage size. */
export function qualifyOffplanLead(l: QualifiableLead): Qualification {
  // Required enquiry fields (budget, timeline, finance, buyer type, viewing,
  // phone) carry most of the score; down-payment readiness and Golden Visa /
  // plan clarity separate Hot from Warm. Hot >= 70, Warm >= 40, else Cold.
  let score = 0; const known: string[] = []; const missing: string[] = [];
  if (l.budgetAED) { score += 20; known.push(`budget AED ${l.budgetAED.toLocaleString()}`); }
  else missing.push('budget');
  if (hasPhone(l)) { score += 15; known.push('WhatsApp'); }
  else missing.push('WhatsApp number');
  const booking = l.bookingTimeline || l.timeline;
  if (booking) {
    score += /now|immediate|this month|30 days|asap|ready/i.test(booking) ? 15 : /just researching|research/i.test(booking) ? 4 : 10;
    known.push(`booking timeline: ${booking}`);
  } else missing.push('booking timeline');
  if (l.finance && l.finance !== 'unknown') {
    score += /not sure|advise/i.test(l.finance) ? 5 : 10;
    known.push(`finance: ${l.finance}`);
  } else missing.push('finance route (developer plan / mortgage / cash)');
  if (l.buyerType) { score += 10; known.push(`buyer type: ${l.buyerType}`); }
  else missing.push('investment vs end-use');
  if (l.viewingIntent) {
    score += /site visit|sales gallery|zoom|video|this week|weekend/i.test(l.viewingIntent) ? 10
      : /whatsapp|details first|call/i.test(l.viewingIntent) ? 6 : 3;
    known.push(`viewing: ${l.viewingIntent}`);
  } else missing.push('viewing preference');
  if (l.downPayment && /ready now|yes|available/i.test(l.downPayment)) { score += 10; known.push(`down payment: ${l.downPayment}`); }
  else if (l.downPayment && /within|month/i.test(l.downPayment)) { score += 6; known.push(`down payment: ${l.downPayment}`); }
  else if (l.downPayment) { score += 2; known.push(`down payment: ${l.downPayment}`); missing.push('down payment ready date'); }
  else missing.push('down payment / booking amount ready');
  if (l.goldenVisa && /yes|interested/i.test(l.goldenVisa)) {
    score += l.budgetAED && l.budgetAED >= 2_000_000 ? 5 : 3;
    known.push(`Golden Visa interest${l.budgetAED && l.budgetAED >= 2_000_000 ? ' (budget AED 2M+)' : ''}`);
  } else if (l.paymentPlan && !/not sure/i.test(l.paymentPlan)) { score += 5; known.push(`payment plan: ${l.paymentPlan}`); }
  if (l.handoverTimeline) known.push(`handover: ${l.handoverTimeline}`);
  score = Math.min(100, score);
  const priority: Priority = score >= 70 ? 'hot' : score >= 40 ? 'warm' : 'cold';
  return { score, priority, known, missing };
}

export function qualifyLead(l: QualifiableLead): Qualification {
  if (l.source === 'offplan-portal' || l.downPayment || l.bookingTimeline) return qualifyOffplanLead(l);
  let score = 0; const known: string[] = []; const missing: string[] = [];
  if (l.budgetAED) { score += 25; known.push(`budget AED ${l.budgetAED.toLocaleString()}`); }
  else missing.push('budget');
  if (hasPhone(l)) { score += 20; known.push('phone/WhatsApp'); }
  else if (l.contact) { score += 8; known.push('contact (no phone)'); missing.push('phone/WhatsApp'); }
  else missing.push('phone/WhatsApp');
  if (l.timeline) {
    const urgent = /now|immediate|this month|1 month|30 days|asap/i.test(l.timeline);
    score += urgent ? 20 : 12; known.push(`timeline: ${l.timeline}`);
  } else missing.push('timeline');
  if (l.finance && l.finance !== 'unknown') {
    score += /pre-?approved|cash/i.test(l.finance) ? 15 : 10;
    known.push(`finance: ${l.finance}`);
  } else missing.push('cash vs mortgage/pre-approval');
  if (l.buyerType) { score += 10; known.push(l.buyerType); }
  else missing.push('end-user vs investor');
  if (l.viewingIntent) { score += 10; known.push(`viewing: ${l.viewingIntent}`); }
  else missing.push('viewing intent');
  const priority: Priority = score >= 70 ? 'hot' : score >= 40 ? 'warm' : 'cold';
  return { score, priority, known, missing };
}

export const DEFAULT_AUTO_REPLY_TEMPLATE =
  'Hi {name}, thanks for your enquiry about {listing}. I have received your message and will confirm the details for you shortly. To help me assist you faster, may I know: {questions} — Mark, Master Dubai Realtor';

const QUESTION_FOR: Record<string, string> = {
  budget: 'your budget',
  'phone/WhatsApp': 'your WhatsApp number',
  timeline: 'your preferred move-in / purchase timeline',
  'cash vs mortgage/pre-approval': 'whether you are buying cash or with a mortgage (pre-approved?)',
  'end-user vs investor': 'whether this is for yourself to live in or as an investment',
  'viewing intent': 'when you would like to view',
  'WhatsApp number': 'your WhatsApp number',
  'down payment / booking amount ready': 'whether your booking / down payment amount is ready',
  'down payment ready date': 'when your down payment will be ready',
  'booking timeline': 'when you plan to book',
  'finance route (developer plan / mortgage / cash)': 'your preferred finance route (developer payment plan, mortgage or cash)',
  'investment vs end-use': 'whether this is for investment or end-use',
  'viewing preference': 'whether you prefer a site visit, Zoom call, or details on WhatsApp first',
};

/** Fill template; ask only missing qualifying questions. Template only — never sends. */
export function buildAutoReply(l: QualifiableLead, template = DEFAULT_AUTO_REPLY_TEMPLATE): string {
  const q = qualifyLead(l);
  const asks = q.missing.map((m) => QUESTION_FOR[m]).filter(Boolean);
  const questions = asks.length
    ? asks.map((a, i) => `${i + 1}) ${a}`).join(', ') + '?'
    : 'is there anything specific you would like me to confirm first?';
  const first = (l.name || '').trim().split(/\s+/)[0] || 'there';
  const listing = l.interest || [l.area, l.beds !== undefined ? (l.beds === 0 ? 'studio' : `${l.beds}BR`) : ''].filter(Boolean).join(' ') || 'the property';
  return template
    .replaceAll('{name}', first)
    .replaceAll('{listing}', listing)
    .replaceAll('{questions}', questions);
}

export interface SubmissionInput {
  developer: string; project: string; agentName?: string; agentCode?: string;
}
export function buildSubmissionSummary(l: QualifiableLead & { source?: string }, s: SubmissionInput, date = new Date()): string {
  const q = qualifyLead(l);
  const agent = s.agentName?.trim() || 'Mark Stephen, Master Dubai Realtor';
  const lines = [
    `Developer lead submission — ${s.developer}`,
    `Project: ${s.project}`,
    `Lead: ${l.name}`,
    `Contact: ${l.whatsapp || l.contact || '—'}`,
    `Interest: ${l.interest || l.area || '—'}${l.beds !== undefined ? ` · ${l.beds === 0 ? 'Studio' : `${l.beds}BR`}` : ''}`,
    `Budget: ${l.budgetAED ? `AED ${l.budgetAED.toLocaleString()}` : 'to confirm'}`,
    `Timeline: ${l.timeline || 'to confirm'}`,
    `Finance: ${l.finance || 'to confirm'} · Buyer: ${l.buyerType || 'to confirm'} · Viewing: ${l.viewingIntent || 'to confirm'}`,
    `Qualification: ${q.priority.toUpperCase()} (${q.score}/100) — known: ${q.known.join(', ') || 'none'}; missing: ${q.missing.join(', ') || 'none'}`,
    `Source: ${l.source || 'direct'}`,
    `Submitted: ${date.toISOString().slice(0, 10)}`,
    `Submitting broker: ${agent}${s.agentCode?.trim() ? ` (code: ${s.agentCode.trim()})` : ''}`,
    'Please register this lead under the above broker for commission protection.',
  ];
  return lines.join('\n');
}

/** Clear-spam / junk detection. Conservative: real enquiries with no budget
 * are NOT junk on their own — only solicitation/spam patterns, link floods,
 * and test entries are auto-junked. Repeated no-budget duplicates are
 * handled by the CRM junk sweep. */
export function detectJunkLead(l: { name?: string; contact?: string; whatsapp?: string; budgetAED?: number; interest?: string; notes?: string; message?: string }): string | null {
  const text = `${l.name || ''} ${l.interest || ''} ${l.notes || ''} ${l.message || ''}`.toLowerCase();
  const links = (text.match(/https?:\/\/|www\.|t\.me\/|bit\.ly/g) || []).length;
  if (links >= 3) return 'Link flood (spam)';
  const spam: [RegExp, string][] = [
    [/crypto|bitcoin|forex|binary option|trading signal|investment scheme|guaranteed (profit|return)/, 'Crypto/forex spam'],
    [/casino|betting|gambling|slot game/, 'Gambling spam'],
    [/earn (money|\$|aed)|work from home|passive income|make money online/, 'Money-making spam'],
    [/(seo|digital marketing|social media marketing|lead generation) (services|agency|offer)|buy (followers|likes|reviews)|increase your (sales|traffic|followers)/, 'Marketing solicitation'],
    [/loan (approved|offer)|credit card offer|debt relief/, 'Loan/credit spam'],
    [/viagra|pharmacy|weight loss|adult dating|sex chat/, 'Adult/pharma spam'],
    [/we (can|will) (sell|rent) your|list your property with us|partner with us to sell/, 'Broker solicitation'],
  ];
  for (const [re, reason] of spam) if (re.test(text)) return reason;
  const phoneDigits = `${l.whatsapp || ''} ${l.contact || ''}`.replace(/\D/g, '');
  if (phoneDigits.length >= 7 && (/^(\d)\1+$/.test(phoneDigits) || /(\d)\1{6,}/.test(phoneDigits))) return 'Fake phone number';
  const nameLetters = (l.name || '').replace(/[^a-z]/gi, '');
  if (nameLetters.length >= 12 && !/[aeiou]/i.test(nameLetters)) return 'Gibberish name (likely bot)';
  if (/^(test|testing|asdf|qwerty|xxx|abc|demo|sample)(\s|\d)*$/.test((l.name || '').trim().toLowerCase()) && !l.budgetAED) return 'Test entry';
  if (!l.contact && !l.whatsapp && !l.budgetAED && text.replace(/[^a-z]/g, '').length < 8) return 'Empty enquiry (no contact, no budget, no detail)';
  return null;
}
