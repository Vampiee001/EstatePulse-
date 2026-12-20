# EstatePulse + Off-plan Concierge — one system

**Off-plan Concierge** is the client-facing shop window (off-plan property
cards, inquiry/contact/promotion forms). **EstatePulse** is the CRM brain
(lead pipeline, inventory matching, listing pack, AED 99/199 subscriptions).

```
Client inquiry (Concierge form)
  -> POST Concierge /api/leads            (browser -> Concierge server)
  -> POST EstatePulse /api/public/leads   (server -> server, x-lead-intake-key)
  -> Lead in EstatePulse Pipeline: status=new, priority=warm,
     source=off-plan-concierge, deduped by contact+interest
```
If EstatePulse is unreachable or unconfigured, Concierge saves the inquiry to
`data/lead-queue.json` (gitignored) and still thanks the client — no inquiry
is silently lost. Re-send queued entries manually once intake is fixed.

## Run locally
```sh
# Terminal 1 — EstatePulse (CRM)
cd EstatePulse-
# .env: LEAD_INTAKE_KEY=<openssl rand -hex 32>
#       LEAD_INTAKE_OWNER_EMAIL=<email you will sign up with>
PORT=3221 bun run dev        # or: npm run dev
# Sign up in the UI with LEAD_INTAKE_OWNER_EMAIL first (intake owner).

# Terminal 2 — Off-plan Concierge (shop window)
cd Off-plan-Concierge-
# .env: ESTATEPULSE_INTAKE_URL=http://localhost:3221/api/public/leads
#       ESTATEPULSE_INTAKE_KEY=<same value as LEAD_INTAKE_KEY>
PORT=3222 bun run dev
```
Submit the Concierge contact form; the lead appears in EstatePulse Pipeline.

## Security
- Intake key is server-side only on both apps; never put it in browser code,
  chat, or git. Minimum 24 chars (use 64 hex chars from `openssl rand -hex 32`).
- Wrong/missing key -> 401 (constant-time compare). Unconfigured -> 503.
- Rate limit 20 inquiries/minute/IP; body cap 16KB; name + phone/email required.
- No other EstatePulse endpoint is opened by this: CRM/AI/billing still
  require login (+ subscription when Stripe is configured).

## Deploy / go-live still needed (Mark)
1. Gemini API key (AI Studio) -> `GEMINI_API_KEY` on both services.
2. Stripe UAE account + AED 99/199 products -> `STRIPE_SECRET_KEY`,
   `STRIPE_PRICE_ID_STARTER`, `STRIPE_PRICE_ID_PRO`, `STRIPE_WEBHOOK_SECRET`.
3. Render/Railway: two web services (one per repo) + persistent disk for
   EstatePulse `DATA_DIR`; set `AUTH_SECRET`, `APP_URL`, intake env above with
   the public EstatePulse URL. Keys go in host env only — never in chat.
4. Sign up on deployed EstatePulse with `LEAD_INTAKE_OWNER_EMAIL`, submit a
   test inquiry on Concierge, confirm it lands in Pipeline, then test a real
   Stripe purchase in test mode before charging.

## Off-plan lead flow (broker: Mark Stephen, Master Dubai Realtor)
Mark's flow: **boost himself → lead generation → qualify → auto-reply →
submit qualified leads to developer.**
1. Boosted ads / Off-plan Concierge inquiries land in the Pipeline
   (intake above), or add leads manually with project, timeline, finance
   (cash/mortgage/pre-approved), end-user/investor and viewing intent.
2. Every lead is auto-scored Hot/Warm/Cold (0–100) with known/missing:
   budget, phone/WhatsApp, timeline, finance, buyer type, viewing intent.
3. "Generate auto-reply" fills the saved acknowledgement template
   (default signed "Mark, Master Dubai Realtor") asking only missing
   questions. Template generation/copy only — EstatePulse never sends it.
4. "Submit to developer": developer + project + broker code (optional).
   Blocked without contact/project; cold leads require confirmation.
   Generates a WhatsApp-ready summary ("Submitting broker: Mark Stephen,
   Master Dubai Realtor") for commission protection, records
   submittedTo/submittedAt/summary on the lead, moves stage to `offer`,
   and the Pipeline "Submitted to developer" filter lists them.
   Copy and send the summary yourself — nothing is sent automatically.
