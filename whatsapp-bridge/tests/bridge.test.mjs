import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ClaimStore, processMessage, budgetFromText, buildWelcome } from '../bridge-core.mjs';

const tmpStore = () => new ClaimStore(path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'wa-')), 'claims.json'));
const msg = (over = {}) => ({ id: 'm1', phone: '971501234567', name: 'Sara Khan', fromMe: false, text: 'Hi, I am interested in KORE off-plan, budget AED 800k', at: '2026-12-28T15:00:00Z', ...over });

test('property enquiry: saves first, welcomes once, merges claim', async () => {
  const posts = []; const sends = [];
  const deps = { store: tmpStore(), postLead: async (p) => { posts.push(p); return { ok: true, shouldAutoReply: true, questions: ['budget', 'timeline'] }; }, send: async (ph, t) => sends.push([ph, t]) };
  assert.equal(await processMessage(msg(), deps), 'saved-and-welcomed');
  assert.equal(posts.length, 2);
  assert.equal(posts[0].autoReplied, false); assert.equal(posts[0].source, 'whatsapp');
  assert.equal(posts[0].budgetAED, 800000);
  assert.equal(posts[1].autoReplied, true);
  assert.equal(sends.length, 1);
  assert.match(sends[0][1], /Hi Sara/); assert.match(sends[0][1], /Master Dubai Realtor/);
  assert.doesNotMatch(sends[0][1], /AED 706|available|discount/i);
});

test('no duplicate: same message id and 24h claim', async () => {
  const store = tmpStore(); let sends = 0;
  const deps = { store, postLead: async () => ({ ok: true, shouldAutoReply: true }), send: async () => { sends++; } };
  await processMessage(msg(), deps);
  assert.equal(await processMessage(msg(), deps), 'ignored-duplicate-message');
  assert.equal(await processMessage(msg({ id: 'm2', text: 'Also interested in Chavelle Meydan' }), deps), 'saved-claim-24h');
  assert.equal(sends, 1);
});

test('already auto-replied on another channel: no send', async () => {
  let sends = 0;
  const out = await processMessage(msg(), { store: tmpStore(), postLead: async () => ({ ok: true, shouldAutoReply: false, alreadyAutoReplied: true }), send: async () => { sends++; } });
  assert.equal(out, 'saved-already-replied-other-channel'); assert.equal(sends, 0);
});

test('personal chat ignored, nothing saved', async () => {
  let posts = 0;
  const out = await processMessage(msg({ text: 'Happy birthday brother, see you at dinner' }), { store: tmpStore(), postLead: async () => { posts++; return { ok: true }; }, send: async () => {} });
  assert.equal(out, 'ignored-personal'); assert.equal(posts, 0);
});

test('terms question saved for Mark, no auto-reply', async () => {
  let sends = 0; let posts = 0;
  const out = await processMessage(msg({ text: 'Is KORE still available and how much is the payment plan?' }), { store: tmpStore(), postLead: async () => { posts++; return { ok: true, shouldAutoReply: true }; }, send: async () => { sends++; } });
  assert.equal(out, 'saved-terms-for-mark'); assert.equal(posts, 1); assert.equal(sends, 0);
});

test('junk saved as junk, no reply; send failure keeps claim', async () => {
  const out = await processMessage(msg({ text: 'Crypto trading signal, earn money with property investors' }), { store: tmpStore(), postLead: async () => ({ ok: true, junk: true, shouldAutoReply: false }), send: async () => { throw new Error('must not send'); } });
  assert.equal(out, 'saved-junk-no-reply');
  const store = tmpStore();
  const fail = await processMessage(msg({ id: 'x1' }), { store, postLead: async () => ({ ok: true, shouldAutoReply: true }), send: async () => { throw new Error('boom'); } });
  assert.equal(fail, 'send-failed-claim-kept');
  assert.equal(store.claimFresh('971501234567'), false);
});

test('budget + template helpers', () => {
  assert.equal(budgetFromText('budget 2.1m'), 2100000);
  assert.equal(budgetFromText('hello'), undefined);
  assert.match(buildWelcome({ name: 'Omar', interest: 'KORE' }), /1\) budget/);
});
