import { test } from 'node:test';
import assert from 'node:assert/strict';
import { handleRequest, parsePropertyText, parseTelegramChannelHtml, syncTelegramChannels, type Env } from '../worker/index';

const env = (): Env => ({
  __kv: new Map(), AUTH_SECRET: 'test-secret', LEAD_INTAKE_OWNER_EMAIL: 'mark@test.local',
  ASSETS: { fetch: async () => new Response('<html>EstatePulse offplan</html>', { headers: { 'content-type': 'text/html' } }) },
});
const req = (path: string, init: any = {}) => new Request(`http://localhost${path}`, {
  ...init, headers: { 'content-type': 'application/json', ...(init.headers || {}) },
  body: init.body ? JSON.stringify(init.body) : undefined,
});

test('health + offplan page', async () => {
  const e = env();
  const h = await (await handleRequest(req('/api/health'), e)).json() as any;
  assert.equal(h.status, 'ok'); assert.equal(h.platform, 'cloudflare-workers');
  const page = await handleRequest(req('/offplan'), e);
  assert.equal(page.status, 200); assert.match(await page.text(), /offplan/);
});

test('signup, login, lead intake save + duplicate merge, CRM list', async () => {
  const e = env();
  const signup = await handleRequest(req('/api/auth/signup', { method: 'POST', body: { email: 'mark@test.local', password: 'test-password-1', name: 'Mark Stephen' } }), e);
  assert.equal(signup.status, 201);
  const login = await handleRequest(req('/api/auth/login', { method: 'POST', body: { email: 'mark@test.local', password: 'test-password-1' } }), e);
  assert.equal(login.status, 200);
  const { token } = await login.json() as any;
  assert.ok(token);
  const enquiry = { name: 'Local Test Buyer', whatsapp: '+971501234567', project: 'KORE by Imtiaz - DLRC', budgetAED: 800000, bookingTimeline: 'this month', finance: 'developer payment plan', buyerType: 'investment', viewingIntent: 'site visit this week', source: 'offplan-portal' };
  const first = await handleRequest(req('/api/public/offplan-enquiry', { method: 'POST', body: enquiry }), e);
  assert.equal(first.status, 201);
  const firstBody = await first.json() as any;
  assert.equal(firstBody.duplicate, false); assert.ok(firstBody.leadId); assert.ok(firstBody.score > 0);
  const second = await handleRequest(req('/api/public/offplan-enquiry', { method: 'POST', body: { ...enquiry, source: 'instagram', contact: '@localtest' } }), e);
  assert.equal(second.status, 200);
  const secondBody = await second.json() as any;
  assert.equal(secondBody.duplicate, true); assert.equal(secondBody.leadId, firstBody.leadId);
  const list = await handleRequest(req('/api/leads', { headers: { authorization: `Bearer ${token}` } }), e);
  assert.equal(list.status, 200);
  const listBody = await list.json() as any;
  assert.equal(listBody.total, 1); assert.equal(listBody.leads[0].name, 'Local Test Buyer');
});

test('junk lead + validation', async () => {
  const e = env();
  await handleRequest(req('/api/auth/signup', { method: 'POST', body: { email: 'mark@test.local', password: 'test-password-1' } }), e);
  const bad = await handleRequest(req('/api/public/offplan-enquiry', { method: 'POST', body: { name: 'No Fields', whatsapp: '+971501234568' } }), e);
  assert.equal(bad.status, 400);
  const junk = await handleRequest(req('/api/public/offplan-enquiry', { method: 'POST', body: { name: 'Crypto Promo', contact: '@spam', source: 'instagram', interest: 'crypto forex guaranteed profit', message: 'earn money online' } }), e);
  const junkBody = await junk.json() as any;
  assert.equal(junkBody.junk, true);
});

test('channel partner signup, approval, referral to CRM, duplicate flag, commission', async () => {
  const e = env();
  const owner = await handleRequest(req('/api/auth/signup', { method: 'POST', body: { email: 'mark@test.local', password: 'test-password-1', name: 'Mark Stephen' } }), e);
  const { token: ownerToken } = await owner.json() as any;
  const signup = await handleRequest(req('/api/partners/signup', { method: 'POST', body: { name: 'Test Partner', email: 'partner@test.local', whatsapp: '+971501234561', password: 'partner-pass-1', agreementAccepted: true } }), e);
  assert.equal(signup.status, 201);
  const sb = await signup.json() as any;
  assert.equal(sb.partner.status, 'pending'); assert.equal(sb.partner.commissionPct, 20); assert.ok(sb.partner.agreementAcceptedAt);
  const blocked = await handleRequest(req('/api/partners/referrals', { method: 'POST', headers: { authorization: `Bearer ${sb.token}` }, body: { clientName: 'Early Client', whatsapp: '+971502345672', consent: true } }), e);
  assert.equal(blocked.status, 403);
  const noBroker = await handleRequest(req('/api/leads', { headers: { authorization: `Bearer ${sb.token}` } }), e);
  assert.equal(noBroker.status, 403);
  const approve = await handleRequest(req(`/api/partners/admin/partners/${sb.partner.id}`, { method: 'PATCH', headers: { authorization: `Bearer ${ownerToken}` }, body: { status: 'active', commissionPct: 20 } }), e);
  assert.equal(approve.status, 200);
  const ref = await handleRequest(req('/api/partners/referrals', { method: 'POST', headers: { authorization: `Bearer ${sb.token}` }, body: { clientName: 'Referred Buyer', whatsapp: '+971503456783', budgetAED: 900000, area: 'DLRC', project: 'KORE by Imtiaz', timeline: 'this month', finance: 'cash', consent: true } }), e);
  assert.equal(ref.status, 201);
  const rb = await ref.json() as any;
  assert.equal(rb.duplicate, false); assert.ok(rb.score > 0);
  const dup = await handleRequest(req('/api/partners/referrals', { method: 'POST', headers: { authorization: `Bearer ${sb.token}` }, body: { clientName: 'Referred Buyer', whatsapp: '+971503456783', consent: true } }), e);
  const db = await dup.json() as any;
  assert.equal(db.referral.status, 'duplicate');
  const leads = await (await handleRequest(req('/api/leads', { headers: { authorization: `Bearer ${ownerToken}` } }), e)).json() as any;
  assert.equal(leads.total, 1); assert.equal(leads.leads[0].source, 'channel-partner'); assert.equal(leads.leads[0].partnerCode, sb.partner.code);
  const close = await handleRequest(req(`/api/partners/admin/referrals/${rb.referral.id}`, { method: 'PATCH', headers: { authorization: `Bearer ${ownerToken}` }, body: { status: 'closed', commissionAmountAED: 5000, commissionStatus: 'paid' } }), e);
  assert.equal(close.status, 200);
  const me = await (await handleRequest(req('/api/partners/me', { headers: { authorization: `Bearer ${sb.token}` } }), e)).json() as any;
  assert.equal(me.totals.paidAED, 5000); assert.equal(me.totals.closed, 1);
  // adjustable % + two partners same client: split pool 50/50
  const signup2 = await (await handleRequest(req('/api/partners/signup', { method: 'POST', body: { name: 'Second Partner', email: 'partner2@test.local', whatsapp: '+971501234562', password: 'partner-pass-2', agreementAccepted: true } }), e)).json() as any;
  await handleRequest(req(`/api/partners/admin/partners/${signup2.partner.id}`, { method: 'PATCH', headers: { authorization: `Bearer ${ownerToken}` }, body: { status: 'active', commissionPct: 25 } }), e);
  const split = await handleRequest(req(`/api/partners/admin/referrals/${rb.referral.id}`, { method: 'PATCH', headers: { authorization: `Bearer ${ownerToken}` }, body: { commissionPct: 30, secondPartnerId: signup2.partner.id, splitSecondPct: 50 } }), e);
  assert.equal(split.status, 200);
  const splitBody = await split.json() as any;
  assert.equal(splitBody.referral.commissionPct, 30); assert.equal(splitBody.referral.secondPartnerName, 'Second Partner'); assert.equal(splitBody.referral.splitSecondPct, 50);
  const me1 = await (await handleRequest(req('/api/partners/me', { headers: { authorization: `Bearer ${sb.token}` } }), e)).json() as any;
  const me2 = await (await handleRequest(req('/api/partners/me', { headers: { authorization: `Bearer ${signup2.token}` } }), e)).json() as any;
  assert.equal(me1.totals.paidAED, 2500); assert.equal(me2.totals.paidAED, 2500); assert.equal(me2.referrals[0].myCommissionAED, 2500);
  const chat = await (await handleRequest(req('/api/public/vampiee-chat', { method: 'POST', body: { message: 'How do channel partners refer a client and earn commission?' } }), e)).json() as any;
  assert.match(chat.reply, /20%/); assert.match(chat.reply, /adjustable/i); assert.match(chat.reply, /split/i); assert.match(chat.reply, /\/partners/);
  assert.doesNotMatch(chat.reply, /not.*(broker|employee)/i);
});


test('password reset: bootstrap link, single-use, login with new password', async () => {
  const cryptoHash = async (v: string) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v)))].map((b) => b.toString(16).padStart(2, '0')).join('');
  const e: Env = { ...env(), RESET_BOOTSTRAP_HASH: await cryptoHash('test-bootstrap-code') };
  await handleRequest(req('/api/auth/signup', { method: 'POST', body: { email: 'reset@test.local', password: 'old-password-1', name: 'Reset Test' } }), e);
  const denied = await handleRequest(req('/api/auth/reset-link', { method: 'POST', headers: { 'cf-connecting-ip': '10.9.9.1' }, body: { email: 'reset@test.local', bootstrapCode: 'wrong' } }), e);
  assert.equal(denied.status, 403);
  const link = await handleRequest(req('/api/auth/reset-link', { method: 'POST', headers: { 'cf-connecting-ip': '10.9.9.2' }, body: { email: 'reset@test.local', bootstrapCode: 'test-bootstrap-code' } }), e);
  assert.equal(link.status, 200);
  const lb = await link.json() as any;
  const token = new URLSearchParams(lb.resetUrl.split('?')[1]).get('token');
  assert.ok(token); assert.ok(Date.parse(lb.expiresAt) > Date.now());
  const generic = await handleRequest(req('/api/auth/reset-request', { method: 'POST', headers: { 'cf-connecting-ip': '10.9.9.3' }, body: { email: 'nobody@test.local' } }), e);
  assert.equal(generic.status, 200);
  const reset = await handleRequest(req('/api/auth/reset-password', { method: 'POST', headers: { 'cf-connecting-ip': '10.9.9.4' }, body: { token, newPassword: 'new-password-2' } }), e);
  assert.equal(reset.status, 200);
  const reuse = await handleRequest(req('/api/auth/reset-password', { method: 'POST', headers: { 'cf-connecting-ip': '10.9.9.5' }, body: { token, newPassword: 'another-pass-3' } }), e);
  assert.equal(reuse.status, 400);
  const login = await handleRequest(req('/api/auth/login', { method: 'POST', body: { email: 'reset@test.local', password: 'new-password-2' } }), e);
  assert.equal(login.status, 200);
});

test('bulk import dedupe: distinct phones same name+interest both kept, re-run idempotent', async () => {
  const e = env();
  const signup = await handleRequest(req('/api/auth/signup', { method: 'POST', body: { email: 'mark@test.local', password: 'test-password-1' } }), e);
  const { token } = await signup.json() as any;
  const rows = [
    { name: 'Same Name', contact: '+971501111111', interest: 'KORE', priority: 'warm' },
    { name: 'Same Name', contact: '+971502222222', interest: 'KORE', priority: 'hot' },
    { name: 'No Contact', interest: 'KORE' },
    { name: 'No Contact', interest: 'KORE' },
  ];
  const first = await (await handleRequest(req('/api/leads/import', { method: 'POST', headers: { authorization: `Bearer ${token}` }, body: { leads: rows } }), e)).json() as any;
  assert.equal(first.created, 3); assert.equal(first.skipped, 1); assert.equal(first.total, 3);
  const again = await (await handleRequest(req('/api/leads/import', { method: 'POST', headers: { authorization: `Bearer ${token}` }, body: { leads: rows } }), e)).json() as any;
  assert.equal(again.created, 0); assert.equal(again.total, 3);
});

test('telegram property bot: parse, secret, save, dedupe', async () => {
  const p = parsePropertyText('2BR in JVC AED 1,200,000 https://www.bayut.com/property/1 call 0585538382');
  assert.equal(p.portal,'Bayut'); assert.equal(p.priceAED,1200000); assert.equal(p.bedrooms,2); assert.equal(p.area,'JVC');
  const e:any={ __kv:new Map(), TELEGRAM_WEBHOOK_SECRET:'s3cret', LEAD_INTAKE_OWNER_EMAIL:'mark@test.local' };
  e.__kv.set('users',[{id:'u1',email:'mark@test.local'}]);
  const bad=await handleRequest(new Request('https://x/api/telegram/webhook',{method:'POST',headers:{'x-telegram-bot-api-secret-token':'wrong'},body:'{}'}),e);
  assert.equal(bad.status,401);
  const body=JSON.stringify({message:{chat:{id:1},text:'Studio in Arjan AED 510,000 phone 0585538382'}});
  const ok=await handleRequest(new Request('https://x/api/telegram/webhook',{method:'POST',headers:{'x-telegram-bot-api-secret-token':'s3cret'},body}),e);
  const j:any=await ok.json(); assert.equal(j.ok,true); assert.equal(j.parsed.priceAED,510000);
  assert.equal(e.__kv.get('crm').units.length,1);
  const dup=await handleRequest(new Request('https://x/api/telegram/webhook',{method:'POST',headers:{'x-telegram-bot-api-secret-token':'s3cret'},body}),e);
  assert.equal((await dup.json() as any).duplicate,true); assert.equal(e.__kv.get('crm').units.length,1);
});

test('telegram set-webhook: fixed url, env secret, token never returned', async () => {
  const calls: any[] = [];
  const e: any = { __kv: new Map(), TELEGRAM_BOT_TOKEN: 'TESTTOKEN', TELEGRAM_WEBHOOK_SECRET: 's3cret-value' };
  e.__fetch = async (url: string, init: any) => {
    calls.push({ url, body: JSON.parse(init.body) });
    const payload = url.endsWith('/setWebhook')
      ? { ok: true, result: true, description: 'Webhook was set' }
      : { ok: true, result: { url: 'https://estatepulse.vampiee001.workers.dev/api/telegram/webhook', pending_update_count: 0, has_custom_certificate: false } };
    return new Response(JSON.stringify(payload), { status: 200, headers: { 'content-type': 'application/json' } });
  };
  const get = await handleRequest(new Request('https://x/api/telegram/set-webhook'), e);
  assert.equal(get.status, 405);
  const res = await handleRequest(new Request('https://x/api/telegram/set-webhook', { method: 'POST' }), e);
  const j: any = await res.json();
  assert.equal(res.status, 200); assert.equal(j.ok, true); assert.equal(j.description, 'Webhook was set');
  assert.equal(j.webhook.url, 'https://estatepulse.vampiee001.workers.dev/api/telegram/webhook');
  assert.equal(j.webhook.pending_update_count, 0);
  assert.equal(calls[0].body.url, 'https://estatepulse.vampiee001.workers.dev/api/telegram/webhook');
  assert.equal(calls[0].body.secret_token, 's3cret-value');
  assert.ok(!JSON.stringify(j).includes('TESTTOKEN'));
  const missing = await handleRequest(new Request('https://x/api/telegram/set-webhook', { method: 'POST' }), { __kv: new Map() } as any);
  assert.equal(missing.status, 503);
});

test('telegram channels sync: owner units dedupe/update, investor lead + insights', async () => {
  const ownerHtml = (price: string, id: number) => `<div data-post="directunitsale/${id}"><div class="tgme_widget_message_text js-message_text" dir="auto"><b>Act One, Downtown Dubai</b><br/>• Unit type: 2-bedroom apartment<br/>• Size: 1,106 sq ft<br/>• Area: Downtown Dubai<br/>• Floor: Low<br/>• Series: 04<br/>• Construction status: Ready<br/>• Payment status: Fully paid<br/>• <b>Price: AED ${price}</b><br/>WA +971544049344 (Ivan)</div></div><time datetime="2026-12-29T00:00:00+00:00"></time>`;
  const huntHtml = `<div data-post="DXBHunt/19"><div class="tgme_widget_message_text js-message_text" dir="auto">Looking for units 20% below last recorded sales. Target locations: JLT, Marina, Arjan. Contact @expat2407 only if verified.</div></div>`
    + `<div data-post="DXBHunt/17"><div class="tgme_widget_message_text js-message_text" dir="auto">Offices in JLT remain undervalued; Grade A renovations can rent at strong net yields for patient investors.</div></div>`;
  let ownerPage = ownerHtml('2,950,000', 643);
  const e: any = { __kv: new Map(), LEAD_INTAKE_OWNER_EMAIL: 'mark@test.local' };
  e.__kv.set('users', [{ id: 'u1', email: 'mark@test.local' }]);
  e.__fetch = async (url: string) => new Response(String(url).includes('DXBHunt') ? huntHtml : ownerPage, { status: 200 });
  const first: any = await syncTelegramChannels(e, { force: true });
  assert.equal(first.channels.directunitsale.added, 1);
  assert.equal(first.channels.DXBHunt.requirements, 1);
  assert.equal(first.channels.DXBHunt.insightsAdded, 2);
  let crm = e.__kv.get('crm');
  assert.equal(crm.units.length, 1); assert.equal(crm.units[0].building, 'Act One, Downtown Dubai');
  assert.equal(crm.units[0].beds, 2); assert.equal(crm.units[0].sizeSqft, 1106); assert.equal(crm.units[0].contact, '+971544049344');
  assert.equal(crm.leads.length, 1); assert.equal(crm.leads[0].contact, '@expat2407');
  ownerPage = ownerHtml('2,800,000', 653); // same unit reposted cheaper
  const second: any = await syncTelegramChannels(e, { force: true });
  assert.equal(second.channels.directunitsale.updated, 1);
  crm = e.__kv.get('crm');
  assert.equal(crm.units.length, 1); assert.equal(crm.units[0].priceAED, 2800000);
  assert.equal(crm.units[0].priceHistory.length, 2);
  assert.equal(parseTelegramChannelHtml(huntHtml, 'DXBHunt').length, 2);
});

test('telegram bot buttons: tap unit -> owner details', async () => {
  const sent: any[] = [];
  const e: any = { __kv: new Map(), TELEGRAM_BOT_TOKEN: 'TESTTOKEN', TELEGRAM_WEBHOOK_SECRET: 's3cret', LEAD_INTAKE_OWNER_EMAIL: 'mark@test.local' };
  e.__kv.set('users', [{ id: 'u1', email: 'mark@test.local' }]);
  e.__kv.set('crm', { leads: [], units: [{ id: 'unit-1', userId: 'u1', building: 'Act One, Downtown Dubai', area: 'Downtown Dubai', beds: 2, sizeSqft: 1106, priceAED: 2950000, sourceChannel: 'directunitsale', sourceUrl: 'https://t.me/directunitsale/643', contact: '+971544049344', contactName: 'Ivan (Direct Owner units)', contact2: '+79636963644', contact2Name: 'Alex', commissionNote: 'Channel says seller pays commission — verify with Ivan/Alex before quoting.', updatedAt: '2026-12-29T00:00:00Z' }], settings: {} });
  e.__fetch = async (url: string, init: any) => { sent.push({ url, body: JSON.parse(init.body) }); return new Response(JSON.stringify({ ok: true, result: true }), { status: 200 }); };
  const post = (body: any) => handleRequest(new Request('https://x/api/telegram/webhook', { method: 'POST', headers: { 'x-telegram-bot-api-secret-token': 's3cret', 'content-type': 'application/json' }, body: JSON.stringify(body) }), e);
  const units: any = await (await post({ message: { chat: { id: 7 }, text: '/units' } })).json();
  assert.match(units.reply, /tap a unit/);
  const kb = sent.find((x) => x.body.reply_markup)?.body.reply_markup;
  assert.equal(kb.inline_keyboard[0][0].callback_data, 'unit:unit-1');
  const tapped: any = await (await post({ callback_query: { id: 'cb1', data: 'unit:unit-1', message: { chat: { id: 7 } } } })).json();
  assert.match(tapped.reply, /Ivan.*\+971544049344/);
  assert.match(tapped.reply, /Alex.*\+79636963644/);
  assert.match(tapped.reply, /seller pays commission/);
  const search: any = await (await post({ message: { chat: { id: 7 }, text: 'Act One' } })).json();
  assert.equal(search.search, 'Act One');
  assert.equal(e.__kv.get('crm').units.length, 1); // search did not save a junk unit
});
