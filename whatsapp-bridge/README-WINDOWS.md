# Vampiee WhatsApp Bridge — Windows laptop (free)

Your laptop becomes the WhatsApp auto-reply server. No Oracle, no payment.
Leads go to your free Cloudflare EstatePulse CRM.

## Exact taps (first time, 5 minutes)

1. Unzip this folder anywhere, e.g. Desktop.
2. Double-click **Start-WhatsApp-Bridge.bat**.
   - First run installs free packages (1–2 min). If Node.js is missing it
     tries to install it, or opens nodejs.org — install **LTS**, then
     double-click Start again.
3. A **QR code** appears in the black window.
4. Phone (+971585538382): **WhatsApp → Settings → Linked devices →
   Link a device** → scan the QR.
5. Window says `connected`. Done ✅ Test from another phone:
   "Hi, interested in KORE off-plan" → one welcome reply + lead in CRM.
   Second message within 24h = no second welcome (no duplicates).

## Every day

- Double-click **Start-WhatsApp-Bridge.bat**, leave window open. No QR
  needed again (login saved in `data` folder — never share/delete it).
- **Laptop must stay ON, plugged in, internet on, lid open.**
  Sleep is paused while the window runs, but closing the lid or shutting
  down stops auto-replies until you start it again. Messages received
  while off are answered when it reconnects, if still fresh enquiries.
- Stop: close the Start window (or double-click **Stop-WhatsApp-Bridge.bat**
  and close the Start window).

## What it does

- 1-to-1 property enquiries only. Groups/status/personal chats ignored.
- Saves lead to EstatePulse CRM first (Hot/Warm/Cold), then ONE welcome
  acknowledgement + budget/timeline/viewing questions.
- Never quotes price/availability/terms. Terms questions wait for Mark.
- No duplicate replies (synced claim with other channels, 24h rule).
- Max 30 replies/hour. Message text is never logged.

## If something is wrong

- QR expired: wait, a fresh QR prints automatically.
- "logged out": delete the `data\auth` folder, start again, re-scan QR.
- Window closed by mistake: just double-click Start again.
