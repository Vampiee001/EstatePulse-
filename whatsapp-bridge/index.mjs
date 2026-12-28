// Vampiee WhatsApp bridge — runs on Mark's Oracle Always Free VM.
// Unofficial WhatsApp Web (Baileys) linked device: 1-to-1 only, no bulk,
// welcome acknowledgement only, once per contact per 24h, synced claim via
// Cloudflare EstatePulse. QR is shown in the terminal (SSH) and on a
// localhost-only page protected by BRIDGE_ADMIN_TOKEN (use SSH tunnel).
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import QRCode from 'qrcode';
import qrcodeTerminal from 'qrcode-terminal';
import makeWASocket, { useMultiFileAuthState, DisconnectReason, fetchLatestBaileysVersion } from '@whiskeysockets/baileys';
import { ClaimStore, processMessage, postLeadToCloudflare, digits } from './bridge-core.mjs';

const DATA_DIR = process.env.DATA_DIR || '/data';
const AUTH_DIR = path.join(DATA_DIR, 'auth');
const BASE_URL = process.env.ESTATEPULSE_URL || 'https://estatepulse.vampiee001.workers.dev';
const AUTO_REPLY = process.env.WHATSAPP_AUTO_REPLY !== 'off';
const ADMIN_TOKEN = process.env.BRIDGE_ADMIN_TOKEN || '';
const PORT = Number(process.env.PORT || 8787);
const store = new ClaimStore(path.join(DATA_DIR, 'claims.json'));
const silent = { level: 'silent', child: () => silent, trace() {}, debug() {}, info() {}, warn() {}, error() {}, fatal() {} };

let status = 'starting'; let qrDataUrl = null; let phone = null; let reconnects = 0; let sock = null;
const sendTimes = [];

async function send(phoneDigits, text) {
  const now = Date.now();
  while (sendTimes.length && now - sendTimes[0] > 3_600_000) sendTimes.shift();
  if (sendTimes.length >= 30) throw new Error('hourly send limit');
  if (sendTimes.length && now - sendTimes[sendTimes.length - 1] < 3000)
    await new Promise((r) => setTimeout(r, 3000));
  await new Promise((r) => setTimeout(r, 2000)); // human-ish pause
  await sock.sendMessage(`${phoneDigits}@s.whatsapp.net`, { text });
  sendTimes.push(Date.now());
}

async function start() {
  fs.mkdirSync(AUTH_DIR, { recursive: true });
  const { state, saveCreds } = await useMultiFileAuthState(AUTH_DIR);
  let version;
  try { version = (await Promise.race([fetchLatestBaileysVersion(), new Promise((r) => setTimeout(() => r({}), 5000))])).version; } catch { /* bundled */ }
  sock = makeWASocket({
    auth: state, version, logger: silent,
    browser: ['Vampiee WhatsApp Bridge', 'Chrome', '1.0.0'],
    syncFullHistory: false, markOnlineOnConnect: false, connectTimeoutMs: 30_000,
  });
  sock.ev.on('creds.update', saveCreds);
  sock.ev.on('connection.update', async ({ connection, lastDisconnect, qr }) => {
    if (qr) {
      status = 'qr';
      console.log('\nScan with WhatsApp > Settings > Linked devices > Link a device:\n');
      qrcodeTerminal.generate(qr, { small: true });
      try { qrDataUrl = await QRCode.toDataURL(qr, { width: 320, margin: 2 }); } catch { qrDataUrl = null; }
    }
    if (connection === 'open') {
      status = 'connected'; qrDataUrl = null; reconnects = 0;
      phone = digits(String(sock.user?.id || '').split('@')[0].split(':')[0]) || null;
      console.log(`[bridge] connected as …${(phone || '').slice(-4)} autoReply=${AUTO_REPLY}`);
    }
    if (connection === 'close') {
      const code = lastDisconnect?.error?.output?.statusCode;
      sock = null; qrDataUrl = null;
      if (code === DisconnectReason.loggedOut || code === 401) {
        status = 'logged-out';
        console.error('[bridge] logged out by WhatsApp. Delete /data/auth and restart to re-scan.');
        return;
      }
      status = 'reconnecting';
      reconnects += 1;
      const delay = Math.min(60_000, 3000 * 2 ** Math.min(reconnects, 4));
      console.warn(`[bridge] disconnected, reconnect in ${delay / 1000}s`);
      setTimeout(() => start().catch(() => {}), delay);
    }
  });
  sock.ev.on('messages.upsert', async ({ messages, type }) => {
    if (type !== 'notify') return;
    for (const m of messages || []) {
      try {
        const jid = m?.key?.remoteJid || '';
        if (!jid.endsWith('@s.whatsapp.net')) continue; // no groups/status/broadcast
        const text = m?.message?.conversation || m?.message?.extendedTextMessage?.text
          || m?.message?.imageMessage?.caption || m?.message?.videoMessage?.caption || '';
        const outcome = await processMessage({
          id: String(m?.key?.id || ''), phone: digits(jid.split('@')[0]),
          name: m?.pushName || undefined, fromMe: Boolean(m?.key?.fromMe),
          text: String(text), at: new Date(Number(m?.messageTimestamp || Date.now() / 1000) * 1000).toISOString(),
        }, {
          store, send, autoReplyEnabled: AUTO_REPLY && status === 'connected',
          postLead: (p) => postLeadToCloudflare(BASE_URL, p),
        });
        console.log(`[bridge] ${outcome}`); // outcome only, never message content
      } catch { console.warn('[bridge] message handling error'); }
    }
  });
}

// Localhost-only status/QR page. Reach via: ssh -L 8787:127.0.0.1:8787 ubuntu@<vm-ip>
// then open http://127.0.0.1:8787/?token=<BRIDGE_ADMIN_TOKEN>
http.createServer((req, res) => {
  const url = new URL(req.url, 'http://127.0.0.1');
  if (url.pathname === '/health') { res.writeHead(200, { 'content-type': 'application/json' }); return res.end(JSON.stringify({ ok: true, status })); }
  if (!ADMIN_TOKEN || url.searchParams.get('token') !== ADMIN_TOKEN) { res.writeHead(401); return res.end('unauthorized'); }
  res.writeHead(200, { 'content-type': 'text/html' });
  res.end(`<meta name="viewport" content="width=device-width,initial-scale=1"><title>Vampiee WhatsApp Bridge</title>
<body style="font-family:sans-serif;text-align:center;padding:24px"><h2>Vampiee WhatsApp Bridge</h2>
<p>Status: <b>${status}</b>${phone ? ` · …${phone.slice(-4)}` : ''} · auto-reply ${AUTO_REPLY ? 'ON' : 'OFF'}</p>
${qrDataUrl ? `<p>WhatsApp → Settings → Linked devices → Link a device</p><img src="${qrDataUrl}" width="320">` : '<p>No QR (already linked or reconnecting). Refresh in a few seconds.</p>'}
</body>`);
}).listen(PORT, '127.0.0.1', () => console.log(`[bridge] status page on 127.0.0.1:${PORT} (SSH tunnel only)`));

start().catch((e) => { console.error('[bridge] start failed', e?.message); process.exit(1); });
