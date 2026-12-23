# EstatePulse UAE — AI Copilot for Dubai Property Agents

Paid subscription tool (Starter **AED 99/mo**, Pro **AED 199/mo**) for Dubai &
Sharjah agents:

- **Starter:** AI listing descriptions & ad copy, buyer qualification + lead
  reply drafts, **lead pipeline CRM** (New → Contacted → Viewing → Offer →
  Closed; save qualified buyers straight into it), **listing pack generator**
  (one brief → Marketplace title/description, Bayut copy, WhatsApp broadcast,
  Instagram caption, each with copy button), WhatsApp group listing extractor,
  ROI/closing-cost calculator, broker property database & rent alerts.
- **Pro:** everything in Starter, plus **inventory import + lead matching**
  (paste/upload CSV or a Google Sheets link; units are matched to each lead's
  budget/area/beds and ranked), off-plan milestone payment notices, RERA
  90-day tenancy notices, and the AI broker copilot chat.

Lead/inventory data is per-user, stored server-side in `DATA_DIR/crm.json`
(same single-instance + persistent-disk requirement as `users.json`).
Inventory import accepts headers like `Building, Area, Beds, Price, Status`
(aliases recognised, prices like `AED 1.65M` parsed) or headerless rows in
that order; Google Sheets links are converted to CSV export automatically
(sheet must be link-shared).

Stack: React + Vite frontend, Express server (`server.ts`), Google Gemini for
AI generation (with built-in template fallbacks when no key is set),
email/password auth (`server/accounts.ts`), Stripe subscriptions.

## Run locally

```bash
bun install
cp .env.example .env   # fill in what you have; everything is optional locally
bun run dev            # http://localhost:3000
```

Production:

```bash
bun install
bun run build
NODE_ENV=production bun run start
```

Without Stripe env vars the app runs in **demo mode**: anyone can create an
account and use all tools, and billing endpoints return a clear 503. The
moment Stripe is configured, AI endpoints require an active subscription and
Pro endpoints require the Pro plan.

## Environment variables

See [`.env.example`](.env.example). Summary:

| Variable | Required for | Notes |
| --- | --- | --- |
| `GEMINI_API_KEY` | Real AI generation | Without it, tools use template fallbacks |
| `APP_URL` | Stripe redirects | Public URL, no trailing slash |
| `PORT` | Hosting | Usually injected by the host |
| `AUTH_SECRET` | Stable logins | `openssl rand -hex 32` |
| `DATA_DIR` | Account persistence | Point at a persistent disk in production |
| `STRIPE_SECRET_KEY` | Billing | `sk_test_…` first, then `sk_live_…` |
| `STRIPE_PRICE_ID_STARTER` | Billing | Price ID of the AED 99/mo price |
| `STRIPE_PRICE_ID_PRO` | Billing | Price ID of the AED 199/mo price |
| `STRIPE_WEBHOOK_SECRET` | Billing | `whsec_…` from the webhook endpoint |

## One-time setup Mark needs to do

### 1. Gemini API key (free tier available)
1. Go to https://aistudio.google.com/apikey and sign in with your Google account.
2. **Create API key**, copy it, set it as `GEMINI_API_KEY` on the host.
   Never paste it into chat or commit it.

### 2. Stripe account + products
1. Create an account at https://stripe.com (UAE business — you'll need your
   trade licence / Emirates ID and a UAE bank account for payouts).
2. Stay in **test mode** first. Dashboard → **Product catalog** → **Add product**:
   - "EstatePulse Starter" → recurring price **AED 99 / month** → copy the
     price ID (`price_…`) → `STRIPE_PRICE_ID_STARTER`.
   - "EstatePulse Pro" → recurring price **AED 199 / month** → copy the price
     ID → `STRIPE_PRICE_ID_PRO`.
3. Dashboard → **Developers → API keys** → copy the **Secret key**
   (`sk_test_…`) → `STRIPE_SECRET_KEY`.
4. After deploying (so you have a public URL): Dashboard → **Developers →
   Webhooks → Add endpoint** → URL `https://YOUR-DOMAIN/api/billing/webhook`,
   events: `checkout.session.completed`, `customer.subscription.updated`,
   `customer.subscription.deleted`, `invoice.payment_failed`. Copy the
   signing secret (`whsec_…`) → `STRIPE_WEBHOOK_SECRET`.
5. Dashboard → **Settings → Billing → Customer portal** → activate it (lets
   customers update cards and cancel themselves).
6. Test with card `4242 4242 4242 4242`, any future expiry/CVC. When it works,
   repeat products/webhook in **live mode** and swap in the `sk_live_…` key
   and live price IDs.

### 3. Hosting (Render example; Railway is equivalent)
1. https://render.com → **New → Web Service** → connect this GitHub repo.
2. Build command: `bun install && bun run build`
   Start command: `NODE_ENV=production bun run start`
   (If bun isn't available in the build image, use `npm install && npm run build`
   and `NODE_ENV=production npm start`.)
3. Add a **persistent disk** (e.g. mount path `/var/data`) and set
   `DATA_DIR=/var/data` — user accounts live there. Without a disk, accounts
   are wiped on every redeploy.
4. Set all env vars from the table above; `APP_URL` = your Render URL (or
   custom domain once attached).
5. Deploy, open the URL, create an account, and run a test checkout.

## How billing + gating work

- `POST /api/billing/checkout` (logged in, `{plan: "starter"|"pro"}`) →
  Stripe Checkout session URL. The landing page sends new users here right
  after signup when they pick a plan.
- `POST /api/billing/portal` → Stripe customer portal (card, invoices, cancel).
- `POST /api/billing/webhook` → verifies the Stripe signature and updates the
  user's plan/status in the user store.
- AI endpoints require login always; once Stripe is configured they also
  require an active/trialing subscription (402 otherwise), and milestone /
  tenancy / copilot endpoints require Pro.

## Known v1 limits (fix before scaling)

- User store is a JSON file — fine for one instance with a persistent disk;
  move to Postgres/Supabase before running multiple instances.
- No password-reset email flow yet; no email verification.
- No usage limits per plan yet (add monthly generation caps to protect
  Gemini costs).
- Add Terms/Privacy pages and confirm UAE VAT treatment of subscriptions
  with an accountant before charging live customers.

## UAE off-plan portal (merged, one service)
Public client portal at **`/offplan`** on this same service — no second
deploy or payment, no login. Dubai / Abu Dhabi / Sharjah / Ras Al Khaimah
collections with filters, USP + highlights, Golden Visa and 50%-LTV mortgage
guidance, price/details on enquiry. Book/Enquire posts to
`POST /api/public/offplan-enquiry` (rate-limited, deduped) and lands directly
in the Pipeline of the `LEAD_INTAKE_OWNER_EMAIL` account, scored
Hot/Warm/Cold with separate off-plan qualification. Share the `/offplan`
link in boosted ads. The separate Off-plan Concierge integration
(`POST /api/public/leads`, see [INTEGRATION.md](./INTEGRATION.md)) still works
if that app is ever deployed.

## Off-plan lead flow
Boost → generate → qualify (Hot/Warm/Cold score with known/missing) →
auto-reply template (copy only, never auto-sent) → submit qualified leads
to developer with a WhatsApp-ready summary naming the submitting broker
(Mark Stephen, Master Dubai Realtor). See INTEGRATION.md.


## WhatsApp QR connect (unofficial)
WhatsApp tab → Connect shows a QR code; scan with WhatsApp Business →
Settings → Linked devices → Link a device. Sessions (Baileys, no Chromium)
persist per user under `DATA_DIR/whatsapp/<userId>/` on the Render disk and
reconnect on restart. This is an unofficial WhatsApp Web connection —
WhatsApp may restrict numbers sending bulk/automated messages, so sends are
manual-only and rate-limited (1/3s, 30/hour); the welcome auto-reply is off
by default. Optional env: `WHATSAPP_MAX_SESSIONS` (default 5).

## Off-plan portal projects (researched 21 Dec 2026)
`/offplan` lists 13 real projects; starting prices/plans/handovers are indicative from the cited source on each card — verify live availability with the developer before booking. Sources: OffPlan Insider Dubai Dec 2026 launches; Dubai Unpacked (checked 10–20 Dec 2026); Ahyan Real Estate Dec 2026; Zone Immo Abu Dhabi catalogue (20 Dec 2026); Emarat Offplan / Asset Homez / Haven Homes Sharjah (Dec 2026); Homes.me Al Marjan catalogue (21 Dec 2026); OPPS Al Marjan broker guide (Nov 2026); RFR RAK price guide (Dec 2026). Full URLs are in `src/components/OffplanPortal.tsx` project data. Photos are Unsplash, indicative of area only.

## Junk leads, notifications, Excel/Google Sheet sync

- **Junk stage**: spam/solicitation enquiries auto-junk on intake (portal,
  social push, WhatsApp); Pipeline has a Junk filter, per-lead Junk/Restore,
  and an Auto-clean sweep (spam + repeated no-budget duplicates). Junk is
  hidden from All, notifications, and exports.
- **Notifications**: header bell = real unread *new* leads only (imports and
  junk excluded), polled every minute. Enable browser notifications in
  Pipeline for pop-ups while EstatePulse is open.
- **Excel export**: Pipeline → Download Excel (.xlsx) / CSV, columns matching
  the "2026 Leads" sheet.
- **Google Sheet auto-append**: Pipeline → sheet sync setup — paste a Google
  Apps Script web-app URL (script shown in the UI) and every new lead appends
  automatically; or set `GOOGLE_SHEET_WEBHOOK_URL` in the server env.
  Manual "Sync to Google Sheet now" pushes anything pending.
