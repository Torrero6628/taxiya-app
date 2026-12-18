-- TAXIYA-APP: document expiry policy decided by the owner on 2026-12-18.
--  * Reminders 30, 15, 7 and 1 day before a required document expires.
--  * When a required document expires the driver stops receiving trips immediately
--    (existing job private.expire_noncompliant_online_vehicles + current-authorization dispatch guard).
--  * The driver then has 7 days to upload a replacement. If none is approved by then, the account is
--    suspended automatically ("waiting for documents"). It is never deleted, and the suspension is lifted
--    automatically once a current approved replacement exists.

-- 1. A reminder one day before expiry.
alter table public.driver_document_alerts drop constraint if exists driver_document_alerts_alert_type_check;
alter table public.driver_document_alerts add constraint driver_document_alerts_alert_type_check
  check (alert_type in ('expires_30', 'expires_15', 'expires_7', 'expires_1', 'expired'));

-- 2. Alerts: same function as in production, plus the 1-day stage and the DGT driver record.
create or replace function private.generate_driver_document_expiry_alerts()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  inserted_count integer;
begin
  insert into public.driver_document_alerts (owner_id, document_id, alert_type, expires_on)
  select d.owner_id, d.id, stage.alert_type, d.expires_on
    from public.documents d
    cross join lateral (
      values ('expires_30'::text, 30), ('expires_15'::text, 15), ('expires_7'::text, 7), ('expires_1'::text, 1)
    ) as stage(alert_type, days_before)
   where d.validity_type = 'fixed'
     and d.expires_on = (current_date + stage.days_before)
     and d.review_status in ('approved', 'pending')
     and d.document_type in ('driving_license', 'dgt_driver_record', 'insurance', 'itv', 'taxi_license', 'vtc_authorization')
  on conflict (document_id, alert_type) do nothing;

  get diagnostics inserted_count = row_count;

  insert into public.driver_document_alerts (owner_id, document_id, alert_type, expires_on)
  select d.owner_id, d.id, 'expired', d.expires_on
    from public.documents d
   where d.validity_type = 'fixed'
     and d.expires_on < current_date
     and d.review_status in ('approved', 'pending')
     and d.document_type in ('driving_license', 'dgt_driver_record', 'insurance', 'itv', 'taxi_license', 'vtc_authorization')
     -- no "expired" alert for a document the driver has already replaced with a current approved one
     and not exists (
       select 1 from public.documents r
        where r.owner_id = d.owner_id and r.document_type = d.document_type and r.id <> d.id
          and r.review_status = 'approved' and (r.validity_type = 'indefinite' or r.expires_on >= current_date)
     )
  on conflict (document_id, alert_type) do nothing;

  return inserted_count;
end;
$$;

-- 3. Documents expired for more than 7 days with no current approved replacement of the same type.
create or replace view private.drivers_overdue_documents as
  select distinct d.owner_id as driver_id
    from public.documents d
   where d.validity_type = 'fixed'
     and d.review_status = 'approved'
     and d.expires_on < current_date - 7
     and d.document_type in ('driving_license', 'dgt_driver_record', 'insurance', 'itv', 'taxi_license', 'vtc_authorization')
     and not exists (
       select 1 from public.documents r
        where r.owner_id = d.owner_id
          and r.document_type = d.document_type
          and r.id <> d.id
          and r.review_status = 'approved'
          and (r.validity_type = 'indefinite' or r.expires_on >= current_date)
     );

-- 4. Suspend after the 7 days, lift when the documents are current again. Automatic rows are marked 'AUTO:'.
create or replace function private.sync_expired_document_suspensions()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  changed integer := 0;
  step integer;
begin
  insert into public.driver_suspensions (driver_id, reason, note, created_by)
  select o.driver_id, 'expired_documents', 'AUTO: required documents expired more than 7 days ago', null
    from private.drivers_overdue_documents o
   where not exists (
     select 1 from public.driver_suspensions s
      where s.driver_id = o.driver_id and s.lifted_at is null and s.note like 'AUTO:%'
   );
  get diagnostics step = row_count;
  changed := changed + step;

  update public.driver_suspensions s
     set lifted_at = now(), lift_note = 'AUTO: documents are current again'
   where s.reason = 'expired_documents'
     and s.note like 'AUTO:%'
     and s.lifted_at is null
     and not exists (select 1 from private.drivers_overdue_documents o where o.driver_id = s.driver_id);
  get diagnostics step = row_count;
  return changed + step;
end;
$$;

revoke all on function private.sync_expired_document_suspensions() from public, anon, authenticated;
revoke all on private.drivers_overdue_documents from public, anon, authenticated;

-- 5. Run it every day after the alert job (00:10). Only where pg_cron is installed (production).
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule('taxiya-document-grace-suspensions')
      where exists (select 1 from cron.job where jobname = 'taxiya-document-grace-suspensions');
    perform cron.schedule('taxiya-document-grace-suspensions', '20 0 * * *', 'select private.sync_expired_document_suspensions();');
  end if;
end;
$$;
