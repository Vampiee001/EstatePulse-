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
}
export interface Qualification {
  score: number; priority: Priority; known: string[]; missing: string[];
}

const hasPhone = (l: QualifiableLead) => /\d{7,}/.test(`${l.whatsapp || ''} ${l.contact || ''}`);

export function qualifyLead(l: QualifiableLead): Qualification {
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
