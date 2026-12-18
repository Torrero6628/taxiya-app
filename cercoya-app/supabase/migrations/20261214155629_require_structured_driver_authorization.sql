-- Exported from the live Supabase project (applied directly, not previously in GitHub).
-- Structured, Spanish-language Taxi/VTC permit data submitted with the official scan.
-- Client roles cannot read or modify this table directly; trusted API routes use service_role.

create table if not exists public.vehicle_authorizations (
  id uuid primary key default gen_random_uuid(),
  vehicle_id uuid not null unique references public.vehicles(id) on delete cascade,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  document_id uuid not null references public.documents(id) on delete restrict,
  service_type text not null check (service_type in ('taxi', 'vtc')),
  numero_autorizacion text not null check (length(btrim(numero_autorizacion)) between 1 and 160),
  organismo_emisor text not null check (length(btrim(organismo_emisor)) between 1 and 200),
  municipio text not null check (length(btrim(municipio)) between 1 and 120),
  provincia text not null check (length(btrim(provincia)) between 1 and 120),
  comunidad_autonoma text not null check (length(btrim(comunidad_autonoma)) between 1 and 120),
  fecha_expedicion date not null,
  fecha_caducidad date,
  review_status text not null default 'pending'
    check (review_status in ('pending', 'approved', 'rejected', 'expired')),
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  review_notes text check (review_notes is null or length(review_notes) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint vehicle_authorizations_dates_check
    check (fecha_caducidad is null or fecha_caducidad >= fecha_expedicion)
);

create index if not exists vehicle_authorizations_owner_idx
  on public.vehicle_authorizations (owner_id);
create index if not exists vehicle_authorizations_status_idx
  on public.vehicle_authorizations (review_status, fecha_caducidad);

alter table public.vehicle_authorizations enable row level security;
revoke all on public.vehicle_authorizations from anon, authenticated;
grant all on public.vehicle_authorizations to service_role;
drop policy if exists "TAXIYA deny client vehicle authorizations" on public.vehicle_authorizations;
create policy "TAXIYA deny client vehicle authorizations"
  on public.vehicle_authorizations for all to anon, authenticated
  using (false) with check (false);

alter table public.vehicles
  drop constraint if exists vehicles_local_compliance_required_check;
alter table public.vehicles
  add constraint vehicles_local_compliance_required_check
  check (
    verification_status <> 'approved'
    or (
      verification_checklist @> '{"local_compliance_verified": true}'::jsonb
      and verification_checklist @> '{"official_authorization_verified": true}'::jsonb
    )
  )
  not valid;
alter table public.vehicles
  validate constraint vehicles_local_compliance_required_check;

comment on table public.vehicle_authorizations is
  'Private structured record of the official Taxi/VTC authorization. All entered values are transcribed in Spanish from the uploaded permit scan; client roles have no direct access.';
comment on column public.vehicle_authorizations.numero_autorizacion is
  'Número de autorización/licencia, transcrito exactamente del documento oficial en español.';
comment on column public.vehicle_authorizations.organismo_emisor is
  'Organismo emisor, transcrito exactamente del documento oficial en español.';
comment on column public.vehicle_authorizations.fecha_expedicion is
  'Fecha de expedición indicada en el documento oficial.';
comment on column public.vehicle_authorizations.fecha_caducidad is
  'Fecha de caducidad, si figura en el documento oficial; NULL si no se indica.';
