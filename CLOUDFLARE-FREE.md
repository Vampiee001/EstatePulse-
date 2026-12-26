# EstatePulse free version — Cloudflare Workers + Supabase + R2 (US$0/month target)

Render stays live until the free version passes live test + lead count match.
**Do not cancel Render before that.** Live Render disk is full (ENOSPC) and
fallback leads are unmerged — unlock/backup first (see MIGRATION.md).

## Architecture
- **Cloudflare Workers** (`worker/index.ts` + `wrangler.toml`): React/Vite SPA
  from `dist/` as static assets, `/api/*` runs the Worker.
- **Supabase Postgres** `kv_store` via PostgREST (service key, server-only):
  users, crm, calendar, workspace, campaigns, autoreplies, brochures-index,
  secondary-listings, news-cache, dld-cache. Same keys as phase-1 migration,
  so data exported from Render imports unchanged.
- **Cloudflare R2** bucket `estatepulse-files` (binding `FILES`): brochure
  PDFs + listing photos.
- **WhatsApp Baileys QR cannot run on Workers** (needs always-on socket +
  session files). It stays a separate local/Vampiee bridge on Mark's laptop:
  bridge POSTs incoming property enquiries to
  `POST /api/public/offplan-enquiry` with `source:"whatsapp"`, `autoReplied`
  claim honoured by the same merge logic. Website/CRM/leads/booking work
  fully without the bridge; only WhatsApp auto-reply needs laptop online
  (or later official WhatsApp Business API).

## Ported and locally tested
Health, SPA/offplan/agent pages, offplan enquiry (validation, scoring
Hot/Warm/Cold, junk filter, cross-channel merge by phone tail-9/handle/
name+interest, auto-reply claim), signup/login/me/change-password/profile
(PBKDF2), CRM leads list/create/patch/delete/junk/restore/auto-reply draft/
submit-developer/export.csv, notifications, inventory list/delete, calendar
+ public booking + ICS + Pipeline mirror, news RSS + kv cache, DLD cache
read, secondary listings, brochures + listing photos via R2, workspace
collections, campaigns/autoreplies/settings kv, WhatsApp status (bridge note).

## Not ported yet (returns 501, do not fake)
- AI endpoints: `/api/generate-listing`, `/api/copilot-chat`,
  `/api/public/vampiee-chat`, `/api/qualify-buyer`, `/api/listing-pack`,
  `/api/draft-*`, `/api/extract-group-listings` (Gemini REST port next).
- Stripe billing checkout/portal/webhook (demo mode; leads-first, no charging).
- Leads/inventory XLSX import + export.xlsx, sheet-sync, junk-sweep,
  inventory match/import, public concierge intake `/api/public/leads`,
  SEO sitemap/robots/llms + offer page SSR, DLD live fetch (cache read only).
- Legacy Render passwords are scrypt — Workers cannot verify them. Migrated
  users set a new password once (login returns
  `LEGACY_PASSWORD_RESET_REQUIRED`); do this with Mark present, never by chat.
- kv_store is whole-blob per store: concurrent writes can race. Fine for
  single-broker volume; normalized leads table is phase 2.

## Mark signup taps (one at a time, free)
1. cloudflare.com → Sign up free (vampiee001@gmail.com) → verify email.
2. Cloudflare dashboard → R2 → Create bucket `estatepulse-files`.
3. supabase.com → Sign up free (vampiee001@gmail.com) → New project
   `estatepulse` → SQL Editor → run `supabase/migrations/20261226000100_kv_store.sql`.
4. Supabase → Settings → API: copy Project URL + `service_role` key.
   **Never paste keys in chat/GitHub** — they go into Cloudflare secrets only.

## Deploy (Spark, after Mark taps + backup)
```bash
npm run build
npx wrangler secret put SUPABASE_URL
npx wrangler secret put SUPABASE_SERVICE_KEY
npx wrangler secret put AUTH_SECRET        # long random, new value
npx wrangler secret put GEMINI_API_KEY     # optional, AI port later
npx wrangler deploy
```
Free address: `https://estatepulse.<account>.workers.dev`.
Optional own domain later (paid, Mark approval first).

## Migration order (no lead loss)
1. Unlock Render disk (expand to 2 GB) → health `dataWritable:true` →
   fallback leads visible once in Pipeline. No restart before this.
2. Export backup of all stores (users/crm/calendar/workspace/…) → Drive +
   workspace. Record lead count + junk count.
3. Import stores into Supabase `kv_store` (same keys/JSON). Copy brochure
   PDFs + listing photos to R2 `brochures/` + `listing-photos/`.
4. Deploy Workers version, set secrets, sign up/reset Mark password.
5. Live test on workers.dev: health, /offplan phone view, one real enquiry
   save + duplicate merge, CRM count = Render count, booking, brochure
   download, news. Point lead-check cron + Instagram bio link to new URL.
6. Run both 1 week. Only then cancel Render (saves ~US$7.25/month) and
   update EstatePulse URLs everywhere (bio, Marketplace, catalog, Spaces).

## Local test (no account, isolated)
```bash
npm run build
npx tsx --test tests/worker.test.ts tests/storage.test.ts
npx wrangler dev --local --port 8799   # Miniflare, in-memory kv, local R2
npx wrangler deploy --dry-run          # bundle check, uploads nothing
```
Without Supabase env the Worker uses in-memory kv — local test only,
data does not persist. Health says `storage:"memory-local-test-only"`.
