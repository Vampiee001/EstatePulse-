-- EstatePulse phase-1 free migration: JSON stores -> Postgres kv_store.
-- Run once in Supabase SQL editor (or psql "$DATABASE_URL" -f this file).
-- The server also creates this table if missing (initStorage), so this file
-- is the explicit, reviewable record. No client data lives in this repo.
create table if not exists public.kv_store (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

-- Server connects with the direct DATABASE_URL (postgres role), which
-- bypasses RLS. Enable RLS with no policies so anon/authenticated API
-- roles can never read leads/users through PostgREST.
alter table public.kv_store enable row level security;

comment on table public.kv_store is
  'EstatePulse JSON stores (users, crm, workspace, calendar, campaigns, autoreplies, brochures-index, secondary-listings, news-cache, dld-cache). Server-only.';
