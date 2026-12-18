-- Exported from the live Supabase project (applied directly, not previously in GitHub).
-- TAXIYA vehicle registry verification foundation.
-- Stores auditable, privacy-minimized checks from authorized DGT/Transportes
-- services or an administrator's official documentary review. This migration
-- does not fabricate a government dataset or grant unauthorized registry access.

alter table public.vehicles
  add column if not exists dgt_verification_status text not null default 'pending'
    check (dgt_verification_status in ('pending', 'verified', 'manual_verified', 'unavailable', 'failed')),
  add column if not exists dgt_checked_at timestamptz,
  add column if not exists transport_authorization_status text not null default 'pending'
    check (transport_authorization_status in ('pending', 'verified', 'manual_verified', 'not_authorized', 'unavailable', 'failed')),
  add column if not exists transport_authorization_type text
    check (transport_authorization_type is null or transport_authorization_type in ('taxi', 'vtc')),
  add column if not exists transport_authorization_reference text,
  add column if not exists transport_authorization_checked_at timestamptz;

alter table public.vehicles
  drop constraint if exists vehicles_transport_authorization_reference_length_check;
alter table public.vehicles
  add constraint vehicles_transport_authorization_reference_length_check
  check (transport_authorization_reference is null or length(transport_authorization_reference) <= 160);

create table if not exists public.vehicle_registry_checks (
  id uuid primary key default gen_random_uuid(),
  vehicle_id uuid not null references public.vehicles(id) on delete cascade,
  plate_number text not null,
  provider text not null check (provider in (
    'dgt_intv',
    'dgt_pid',
    'transportes_taxi_vtc',
    'regional_authority',
    'manual_official_document'
  )),
  check_type text not null check (check_type in (
    'vehicle_identity',
    'taxi_authorization',
    'vtc_authorization'
  )),
  result text not null check (result in (
    'verified',
    'not_verified',
    'not_authorized',
    'unavailable',
    'error',
    'manual_verified'
  )),
  service_type text check (service_type is null or service_type in ('taxi', 'vtc')),
  checked_at timestamptz not null default now(),
  valid_until timestamptz,
  source_reference text,
  -- Only non-personal vehicle facts are permitted here; never store owner
  -- identity, address, DNI/NIE, or an unfiltered government response.
  vehicle_data jsonb not null default '{}'::jsonb
    check (jsonb_typeof(vehicle_data) = 'object'),
  error_code text,
  reviewed_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint vehicle_registry_checks_source_reference_length_check
    check (source_reference is null or length(source_reference) <= 500),
  constraint vehicle_registry_checks_error_code_length_check
    check (error_code is null or length(error_code) <= 100)
);

create index if not exists vehicle_registry_checks_vehicle_checked_idx
  on public.vehicle_registry_checks (vehicle_id, checked_at desc);

create index if not exists vehicle_registry_checks_plate_checked_idx
  on public.vehicle_registry_checks (upper(plate_number), checked_at desc);

alter table public.vehicle_registry_checks enable row level security;
revoke all on public.vehicle_registry_checks from anon, authenticated;
grant all on public.vehicle_registry_checks to service_role;

comment on column public.vehicles.dgt_verification_status is
  'DGT vehicle identity/administrative lookup status. Verified values require an authorized source or administrator-reviewed official report.';
comment on column public.vehicles.transport_authorization_status is
  'Separate official TAXI/VTC authorization check; DGT vehicle identity alone is not proof of a passenger-transport licence.';
comment on table public.vehicle_registry_checks is
  'Private audit log of minimized DGT and Transportes TAXI/VTC checks. Access is service-role only; never store vehicle-owner personal data or raw government responses.';
