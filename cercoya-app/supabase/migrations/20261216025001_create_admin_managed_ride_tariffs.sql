-- Exported from the live Supabase project (applied directly, not previously in GitHub).
create table if not exists public.ride_tariff_settings (
  province text primary key,
  is_active boolean not null default false,
  currency text not null default 'EUR' check (currency = 'EUR'),
  base_fare_cents integer check (base_fare_cents is null or base_fare_cents between 0 and 1000000),
  per_km_cents integer check (per_km_cents is null or per_km_cents between 0 and 100000),
  per_minute_cents integer check (per_minute_cents is null or per_minute_cents between 0 and 100000),
  minimum_fare_cents integer check (minimum_fare_cents is null or minimum_fare_cents between 1 and 1000000),
  category_multipliers jsonb not null default '{"standard":1}'::jsonb check (jsonb_typeof(category_multipliers) = 'object'),
  extra_fees_cents jsonb not null default '{}'::jsonb check (jsonb_typeof(extra_fees_cents) = 'object'),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id),
  constraint ride_tariff_complete_when_active check (
    not is_active or (
      base_fare_cents is not null and per_km_cents is not null and
      per_minute_cents is not null and minimum_fare_cents is not null and
      category_multipliers ? 'standard'
    )
  )
);
alter table public.ride_tariff_settings enable row level security;
revoke all on public.ride_tariff_settings from anon, authenticated;
grant select, insert, update, delete on public.ride_tariff_settings to service_role;
comment on table public.ride_tariff_settings is 'Admin-managed VTC tariffs by Spanish province. No tariff is active until an administrator explicitly configures and activates it.';
