-- Exported from the live Supabase project (applied directly, not previously in GitHub).
alter table public.trips
  add column if not exists airport_meet_greet boolean not null default false,
  add column if not exists base_fare_cents integer check (base_fare_cents is null or base_fare_cents >= 0),
  add column if not exists category_surcharge_cents integer not null default 0 check (category_surcharge_cents >= 0),
  add column if not exists extras_fare_cents integer not null default 0 check (extras_fare_cents >= 0),
  add column if not exists extras_breakdown jsonb not null default '{}'::jsonb check (jsonb_typeof(extras_breakdown) = 'object');
