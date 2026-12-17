-- TAXIYA-APP: step 1 of controlled replacement, after #25 and schema reconciliation.
-- An administrator invalidates a verified permit and returns the vehicle to the
-- existing document/permit review flow. This never approves the replacement.
-- Keep the restricted audit record, never copy permit scans into an audit log.
create table if not exists private.vehicle_permit_replacement_events (
  id uuid primary key default gen_random_uuid(),
  vehicle_id uuid not null,
  authorization_id uuid not null,
  previous_document_id uuid not null,
  previous_reference text not null,
  declared_replacement_reference text not null,
  admin_id uuid not null,
  reason text not null check(length(btrim(reason)) between 5 and 1000),
  created_at timestamptz not null default now()
);
alter table private.vehicle_permit_replacement_events enable row level security;
revoke all on private.vehicle_permit_replacement_events from public, anon, authenticated;

create or replace function public.begin_vehicle_permit_replacement(
  p_vehicle_id uuid, p_authorization_id uuid, p_expected_updated_at timestamptz,
  p_declared_reference text, p_reason text, p_admin_id uuid
) returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.vehicles%rowtype;
  a public.vehicle_authorizations%rowtype;
  event_id uuid;
begin
  if not exists (select 1 from public.profiles p where p.id=p_admin_id and p.is_admin) then
    raise exception 'ADMIN_REQUIRED' using errcode='42501';
  end if;
  if p_declared_reference is null or length(btrim(p_declared_reference)) not between 1 and 160
    or p_reason is null or length(btrim(p_reason)) not between 5 and 1000 then
    raise exception 'INVALID_REPLACEMENT';
  end if;
  -- Same vehicle row is locked by accept_trip_request before accepting an offer.
  select * into v from public.vehicles where id=p_vehicle_id for update;
  if not found then raise exception 'VEHICLE_NOT_FOUND'; end if;
  if v.verification_status not in ('approved','pending') then
    raise exception 'VEHICLE_REVIEW_REQUIRED';
  end if;
  if exists (select 1 from public.trips t where t.assigned_vehicle_id=v.id
    and t.status in ('accepted','driver_arriving','in_progress')) then
    raise exception 'ACTIVE_TRIP';
  end if;
  select * into a from public.vehicle_authorizations where vehicle_id=v.id for update;
  if not found or a.id is distinct from p_authorization_id or a.updated_at is distinct from p_expected_updated_at
    or a.review_status is distinct from 'approved' or a.owner_id is distinct from v.driver_id
    or a.service_type is distinct from v.service_type then
    raise exception 'PERMIT_CHANGED';
  end if;
  if exists (select 1 from public.vehicle_authorizations other where other.document_id=a.document_id and other.id<>a.id) then
    raise exception 'SHARED_DOCUMENT';
  end if;
  -- An old scan must not qualify as a current document in the re-review.
  update public.documents set review_status='rejected',reviewed_by=p_admin_id,reviewed_at=now(),
    review_notes='Replaced official authorization'
    where id=a.document_id and owner_id=v.driver_id and vehicle_id=v.id
      and document_type=case v.service_type when 'taxi' then 'taxi_license' else 'vtc_authorization' end;
  if not found then raise exception 'PERMIT_DOCUMENT_MISMATCH'; end if;
  insert into private.vehicle_permit_replacement_events(vehicle_id,authorization_id,previous_document_id,
    previous_reference,declared_replacement_reference,admin_id,reason)
    values(v.id,a.id,a.document_id,a.numero_autorizacion,btrim(p_declared_reference),p_admin_id,btrim(p_reason))
    returning id into event_id;
  update public.vehicle_authorizations set review_status='rejected',reviewed_by=p_admin_id,reviewed_at=now(),
    review_notes='Replacement initiated; verify a new scan',updated_at=now() where id=a.id;
  update public.vehicles set verification_status='pending',is_online=false,is_available=false,
    permit_reference=btrim(p_declared_reference),transport_authorization_status='pending',
    transport_authorization_reference=null,verification_checklist='{}'::jsonb,
    verification_notes='Replacement initiated; verify a new scan',updated_at=now() where id=v.id;
  return event_id;
end;
$$;
revoke all on function public.begin_vehicle_permit_replacement(uuid,uuid,timestamptz,text,text,uuid) from public,anon,authenticated;
grant execute on function public.begin_vehicle_permit_replacement(uuid,uuid,timestamptz,text,text,uuid) to service_role;
