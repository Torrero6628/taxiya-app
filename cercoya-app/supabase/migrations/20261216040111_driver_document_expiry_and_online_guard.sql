-- Exported from the live Supabase project (applied directly, not previously in GitHub).

-- TAXIYA driver and vehicle compliance expiry enforcement.
alter table public.documents
  add column if not exists issued_on date,
  add column if not exists expires_on date,
  add column if not exists validity_type text not null default 'fixed';

alter table public.documents
  drop constraint if exists documents_validity_type_check,
  add constraint documents_validity_type_check
    check (validity_type in ('fixed', 'indefinite')),
  drop constraint if exists documents_validity_dates_check,
  add constraint documents_validity_dates_check
    check (
      (validity_type = 'fixed' and (expires_on is null or issued_on is null or expires_on >= issued_on))
      or (validity_type = 'indefinite' and expires_on is null)
    ),
  drop constraint if exists documents_required_expiry_check,
  add constraint documents_required_expiry_check
    check (
      document_type not in ('driving_license', 'insurance', 'itv', 'taxi_license', 'vtc_authorization')
      or (validity_type = 'fixed' and expires_on is not null)
      or (document_type in ('taxi_license', 'vtc_authorization') and validity_type = 'indefinite' and expires_on is null)
    );

alter table public.vehicle_authorizations
  add column if not exists validity_type text not null default 'fixed';

alter table public.vehicle_authorizations
  drop constraint if exists vehicle_authorizations_validity_type_check,
  add constraint vehicle_authorizations_validity_type_check
    check (
      (validity_type = 'fixed' and fecha_caducidad is not null and fecha_caducidad >= fecha_expedicion)
      or (validity_type = 'indefinite' and fecha_caducidad is null)
    );

create or replace function private.vehicle_has_current_authorization(p_vehicle_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select exists (
    select 1
      from public.vehicles v
      join public.vehicle_authorizations a
        on a.vehicle_id = v.id
       and a.owner_id = v.driver_id
       and a.service_type = v.service_type
       and a.review_status = 'approved'
       and (
         (a.validity_type = 'fixed' and a.fecha_caducidad >= current_date)
         or a.validity_type = 'indefinite'
       )
      join public.documents permit_doc
        on permit_doc.id = a.document_id
       and permit_doc.owner_id = v.driver_id
       and permit_doc.vehicle_id = v.id
       and permit_doc.review_status = 'approved'
       and permit_doc.document_type = case v.service_type
         when 'taxi' then 'taxi_license'
         when 'vtc' then 'vtc_authorization'
         else ''
       end
       and (
         (permit_doc.validity_type = 'fixed' and permit_doc.expires_on >= current_date)
         or permit_doc.validity_type = 'indefinite'
       )
      join public.documents driving_doc
        on driving_doc.owner_id = v.driver_id
       and driving_doc.vehicle_id = v.id
       and driving_doc.document_type = 'driving_license'
       and driving_doc.review_status = 'approved'
       and driving_doc.validity_type = 'fixed'
       and driving_doc.expires_on >= current_date
     where v.id = p_vehicle_id
       and v.is_active = true
  );
$function$;

create or replace function private.expire_noncompliant_online_vehicles()
returns integer
language plpgsql
security definer
set search_path = ''
as $function$
declare affected integer;
begin
  update public.vehicles v
     set is_online = false,
         is_available = false,
         updated_at = now()
   where v.is_online = true
     and not private.vehicle_has_current_authorization(v.id);
  get diagnostics affected = row_count;

  delete from public.vehicle_locations l
   where exists (
     select 1 from public.vehicles v
      where v.id = l.vehicle_id
        and v.is_online = false
        and v.is_available = false
   );
  return affected;
end;
$function$;

revoke all on function private.expire_noncompliant_online_vehicles() from public, anon, authenticated, service_role;

do $schedule$
begin
  if exists (select 1 from pg_namespace where nspname = 'cron')
     and to_regclass('cron.job') is not null then
    perform cron.unschedule(jobid) from cron.job where jobname = 'taxiya-driver-compliance-expiry';
    perform cron.schedule(
      'taxiya-driver-compliance-expiry',
      '5 0 * * *',
      'select private.expire_noncompliant_online_vehicles();'
    );
  end if;
end;
$schedule$;
