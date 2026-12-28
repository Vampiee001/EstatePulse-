# Vampiee WhatsApp Bridge

Always-on WhatsApp (Baileys linked device) for Mark Stephen, Master Dubai
Realtor — runs free on Oracle Always Free, leads land in the Cloudflare
EstatePulse CRM. Replaces the Render WhatsApp QR (disk full / paid).

- 1-to-1 only; groups/status/broadcast ignored; personal chats ignored.
- Property enquiry → lead saved to Cloudflare EstatePulse first
  (`source: "whatsapp"`, merged by phone tail-9, Hot/Warm/Cold scored).
- Welcome acknowledgement + qualifying questions only — never price,
  availability, furnished, bills, discounts, payment plans or viewings.
  Terms questions are saved for Mark with no auto-reply.
- No duplicates: message-id dedupe, Cloudflare `shouldAutoReply` /
  `alreadyAutoReplied` claim respected across channels, local 24h claim
  persisted before sending, send failure never retries.
- Max 30 sends/hour, 2s pause. Message content is never logged.
- QR in terminal logs + localhost-only status page (SSH tunnel + token).

Setup: see [ORACLE-SETUP.md](ORACLE-SETUP.md). Tests: `npm test` (mocked,
no WhatsApp account needed).
