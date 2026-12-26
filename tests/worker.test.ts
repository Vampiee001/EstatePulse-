import { test } from 'node:test';
import assert from 'node:assert/strict';
import { handleRequest, type Env } from '../worker/index';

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
