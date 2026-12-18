-- Exported from the live Supabase project (applied directly, not previously in GitHub).

alter table public.trips
  add column if not exists fare_calculation_mode text;

update public.trips
   set fare_calculation_mode = case
     when service_type = 'taxi' then 'taximeter'
     when service_type = 'vtc' then 'fixed_quote'
     else fare_calculation_mode
   end
 where fare_calculation_mode is null;

alter table public.trips
  alter column fare_calculation_mode set default 'fixed_quote';

alter table public.trips
  add constraint trips_fare_calculation_mode_check
  check (fare_calculation_mode in ('taximeter','fixed_quote'));

create table if not exists public.taxi_meter_tariffs (
  id uuid primary key default gen_random_uuid(),
  jurisdiction_type text not null check (jurisdiction_type in ('municipality','province','autonomous_community')),
  jurisdiction_code text not null,
  jurisdiction_name text not null,
  province text not null,
  tariff_code text not null,
  tariff_name text not null,
  effective_from date not null,
  effective_to date,
  start_fare_cents integer,
  minimum_fare_cents integer,
  distance_unit_meters integer,
  distance_unit_fare_cents integer,
  time_unit_seconds integer,
  time_unit_fare_cents integer,
  waiting_minute_fare_cents integer,
  extras_cents jsonb not null default '{}'::jsonb,
  currency text not null default 'EUR' check (currency = 'EUR'),
  status text not null default 'draft' check (status in ('draft','verified','active','retired')),
  official_source_url text,
  official_source_title text,
  verified_at timestamptz,
  verified_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (effective_to is null or effective_to >= effective_from),
  check (start_fare_cents is null or start_fare_cents >= 0),
  check (minimum_fare_cents is null or minimum_fare_cents > 0),
  check (distance_unit_meters is null or distance_unit_meters > 0),
  check (distance_unit_fare_cents is null or distance_unit_fare_cents >= 0),
  check (time_unit_seconds is null or time_unit_seconds > 0),
  check (time_unit_fare_cents is null or time_unit_fare_cents >= 0),
  check (waiting_minute_fare_cents is null or waiting_minute_fare_cents >= 0),
  check (jsonb_typeof(extras_cents) = 'object'),
  check (status <> 'active' or (
    start_fare_cents is not null and minimum_fare_cents is not null and
    distance_unit_meters is not null and distance_unit_fare_cents is not null and
    time_unit_seconds is not null and time_unit_fare_cents is not null and
    official_source_url is not null and length(trim(official_source_url)) > 8 and
    official_source_title is not null and length(trim(official_source_title)) > 2 and
    verified_at is not null and verified_by is not null
  ))
);

create index if not exists taxi_meter_tariffs_jurisdiction_dates_idx
  on public.taxi_meter_tariffs (jurisdiction_code, effective_from desc, effective_to);
create index if not exists taxi_meter_tariffs_active_lookup_idx
  on public.taxi_meter_tariffs (province, jurisdiction_code, tariff_code)
  where status = 'active';

create table if not exists public.taxi_meter_tariff_audit (
  id uuid primary key default gen_random_uuid(),
  tariff_id uuid not null,
  operation text not null check (operation in ('INSERT','UPDATE','DELETE')),
  actor_id uuid,
  old_values jsonb,
  new_values jsonb,
  changed_at timestamptz not null default now()
);

create or replace function private.audit_taxi_meter_tariff_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.taxi_meter_tariff_audit(tariff_id, operation, actor_id, old_values, new_values)
  values (
    coalesce(new.id, old.id),
    tg_op,
    auth.uid(),
    case when tg_op in ('UPDATE','DELETE') then to_jsonb(old) else null end,
    case when tg_op in ('INSERT','UPDATE') then to_jsonb(new) else null end
  );
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

drop trigger if exists taxi_meter_tariff_audit_after_write on public.taxi_meter_tariffs;
create trigger taxi_meter_tariff_audit_after_write
after insert or update or delete on public.taxi_meter_tariffs
for each row execute function private.audit_taxi_meter_tariff_change();

alter table public.taxi_meter_tariffs enable row level security;
alter table public.taxi_meter_tariffs force row level security;
alter table public.taxi_meter_tariff_audit enable row level security;
alter table public.taxi_meter_tariff_audit force row level security;
revoke all on public.taxi_meter_tariffs from anon, authenticated;
revoke all on public.taxi_meter_tariff_audit from anon, authenticated;
