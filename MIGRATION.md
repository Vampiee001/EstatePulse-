# EstatePulse free migration — Render disk-full fix

Goal: Render runs the website only. JSON stores move to Supabase Postgres
(`kv_store`), brochure PDFs + listing photos move to Cloudflare R2.
**Nothing changes until env vars are set** — with no `DATABASE_URL` / `R2_*`,
the app behaves exactly as before (disk only).

## ⛔ Do NOT deploy this before the disk is unlocked
Live Render disk is full (ENOSPC) and fallback-store leads are unmerged.
Deploying/restarting now can lose those leads. Order is mandatory:

1. **Mark:** Render → estatepulse → **Disks** → expand 1 GB → 5 GB
   (about US$1/month extra; disks grow, they don't shrink), confirm/save,
   send screenshot. Spark verifies `/api/health` shows `dataWritable:true`
   and the fallback leads are visible once in Pipeline, no duplicates.
2. **Backup:** export/copy the whole data dir; save in Mark's Google Drive +
   local workspace; check lead count matches Pipeline.
3. Only then deploy this code (still disk mode — no env vars yet) and verify
   the live client view + Pipeline.
4. **Mark taps (one at a time, Spark guides):**
   - supabase.com → sign up free with vampiee001@gmail.com → New project
     (name: estatepulse) → Project Settings → Database → copy the
     **connection string (URI, pooler)** — paste it ONLY into Render env,
     never chat/GitHub.
   - dash.cloudflare.com → sign up free (same email) → R2 → Create bucket
     `estatepulse-files` → R2 → Manage API Tokens → create token with
     Object Read & Write for that bucket. Values go ONLY into Render env.
5. **Render env vars** (estatepulse → Environment), then redeploy once:
   - `DATABASE_URL` = Supabase connection string
   - `KV_STORAGE_MODE=dual` (disk authoritative, DB dual-write + seed)
   - `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`,
     `R2_BUCKET=estatepulse-files`
   - optional `R2_PUBLIC_BASE_URL` (r2.dev/custom domain) for direct photo
     links; without it photos/brochures still serve via the existing
     `/api/public/...` routes from R2.
6. Verify `/api/health`: `storage.mode:"dual"`, `dbReady:true`,
   `disk.usedPct` + `disk.alert`, `r2.enabled:true`. Test with ONE real
   enquiry: lead saves once, duplicate merges, brochure downloads, login.
7. Run dual 48h, compare Pipeline counts daily. Then set
   `KV_STORAGE_MODE=db`, redeploy, re-verify. Disk becomes emergency
   fallback only (WhatsApp session/settings/conversations stay on disk,
   bounded: 500 messages/user + stale-session cleanup on boot).
8. Move old disk brochures/photos to R2, verify public links, delete disk
   copies. After one clean week, decide whether to keep the 5 GB disk for
   WhatsApp auth or shrink/remove it.

## Modes
| KV_STORAGE_MODE | Reads | Writes |
|---|---|---|
| (no DATABASE_URL) | disk | disk — legacy behaviour |
| dual (default with DATABASE_URL) | disk, DB cache fallback | disk + queued DB upsert; disk stores seed missing DB rows on boot |
| db | DB cache (hydrated at boot) | DB upsert; disk only if a DB write fails |

## Health fields
`/api/health` now also returns `storage` (mode/dbReady/pendingWrites/
lastDbErrorCode), `disk` (total/free/usedPct, alert ok|warning ≥70%|
critical ≥85%, whatsapp/brochures/listingPhotos bytes) and `r2.enabled`.
No secrets or client data in health output.

## Honest limits
- Supabase free tier can pause after inactivity and limits can change —
  re-check at signup; daily traffic + news refresh should keep it active.
- R2 free tier is 10 GB storage; egress via r2.dev is rate-limited —
  fine at current volume, custom domain later if needed.
- WhatsApp Baileys auth stays on disk in phase 1 (cleanup deletes only
  stale session/pre-key files >30 days, max 500/run, never `creds.json`).
- Phase 2 (later): normalized `leads` table + WhatsApp auth in DB.
