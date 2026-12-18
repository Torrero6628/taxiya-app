-- TAXIYA-APP: document expiry policy decided by the owner on 2026-12-18 (reviewed by ChatGPT in PR #40).
--  * Business date is the Spanish date (Europe/Madrid). expires_on is the LAST VALID day.
--  * Reminders 30, 15, 7 and 1 day before expiry.
--  * From the first day after expiry the vehicle cannot go online or receive trips (a trip already in progress is not touched).
--  * The driver then has 7 days (expiry+1 .. expiry+7). On expiry+8 without a current approved replacement
--    for THAT vehicle and document type, and with no other compliant vehicle, the account is paused automatically.
--    It is never deleted. The pause is lifted automatically when the replacement is approved.
-- Documents of different vehicles are never interchangeable (matched by vehicle_id).

create or replace function private.madrid_today()
returns date
language sql
stable
set search_path = ''
as $$ select (now() at time zone 'Europe/Madrid')::date $$;

-- 1. Alerts: one-day stage, and a way to close an alert without deleting history.
alter table public.driver_document_alerts drop constraint if exists driver_document_alerts_alert_type_check;
alter table public.driver_document_alerts add constraint driver_document_alerts_alert_type_check
  check (alert_type in ('expires_30', 'expires_15', 'expires_7', 'expires_1', 'expired'));
alter table public.driver_document_alerts add column if not exists resolved_at timestamptz;
create index if not exists driver_document_alerts_open_idx on public.driver_document_alerts (owner_id) where resolved_at is null;

-- 2. Suspensions: say where they came from, and allow only one open automatic pause per driver.
alter table public.driver_suspensions add column if not exists source text not null default 'admin';
alter table public.driver_suspensions drop constraint if exists driver_suspensions_source_check;
alter table public.driver_suspensions add constraint driver_suspensions_source_check check (source in ('admin', 'auto_documents'));
create unique index if not exists driver_suspensions_one_open_auto_per_driver
  on public.driver_suspensions (driver_id) where source = 'auto_documents' and lifted_at is null;

-- 3. A current approved replacement of the same type for the same vehicle.
create or replace function private.has_current_replacement(p_owner uuid, p_vehicle uuid, p_type text, p_except uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.documents r
     where r.owner_id = p_owner
       and r.document_type = p_type
       and r.vehicle_id is not distinct from p_vehicle
       and r.id is distinct from p_except
       and r.review_status = 'approved'
       and (r.validity_type = 'indefinite' or r.expires_on >= private.madrid_today())
  );
$$;

-- 4. Alerts (same shape as production, plus the 1-day stage, DGT record and Madrid date).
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
     and d.expires_on = (private.madrid_today() + stage.days_before)
     and d.review_status in ('approved', 'pending')
     and d.document_type in ('driving_license', 'dgt_driver_record', 'insurance', 'itv', 'taxi_license', 'vtc_authorization')
  on conflict (document_id, alert_type) do nothing;
  get diagnostics inserted_count = row_count;

  insert into public.driver_document_alerts (owner_id, document_id, alert_type, expires_on)
  select d.owner_id, d.id, 'expired', d.expires_on
    from public.documents d
   where d.validity_type = 'fixed'
     and d.expires_on < private.madrid_today()
     and d.review_status in ('approved', 'pending')
     and d.document_type in ('driving_license', 'dgt_driver_record', 'insurance', 'itv', 'taxi_license', 'vtc_authorization')
     and not private.has_current_replacement(d.owner_id, d.vehicle_id, d.document_type, d.id)
  on conflict (document_id, alert_type) do nothing;
  return inserted_count;
end;
$$;

-- 5. Vehicles with an overdue required document (expired more than 7 days, no replacement for that vehicle).
create or replace view private.vehicles_overdue_documents as
  select distinct v.id as vehicle_id, v.driver_id
    from public.vehicles v
    join public.documents d
      on d.owner_id = v.driver_id and (d.vehicle_id = v.id or d.vehicle_id is null)
   where v.is_active = true
     and d.validity_type = 'fixed'
     and d.review_status = 'approved'
     and d.expires_on < private.madrid_today() - 7
     and d.document_type in ('driving_license', 'dgt_driver_record', 'insurance', 'itv', 'taxi_license', 'vtc_authorization')
     and not private.has_current_replacement(d.owner_id, d.vehicle_id, d.document_type, d.id);

-- A driver is overdue when every active vehicle is overdue (another compliant vehicle keeps the account working).
create or replace view private.drivers_overdue_documents as
  select o.driver_id
    from (select distinct driver_id from private.vehicles_overdue_documents) o
   where not exists (
     select 1 from public.vehicles v
      where v.driver_id = o.driver_id and v.is_active = true
        and not exists (select 1 from private.vehicles_overdue_documents x where x.vehicle_id = v.id)
   );

-- 6. Immediate rule for insurance, ITV and DGT record (the production authorization check covers permit and licence).
create or replace function private.vehicle_has_current_required_documents(p_vehicle_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.vehicles v where v.id = p_vehicle_id)
     and not exists (
       select 1 from unnest(array['insurance', 'itv', 'dgt_driver_record']) as required(document_type)
        where not exists (
          select 1 from public.vehicles v
            join public.documents d on d.owner_id = v.driver_id and (d.vehicle_id = v.id or d.vehicle_id is null)
           where v.id = p_vehicle_id
             and d.document_type = required.document_type
             and d.review_status = 'approved'
             and d.validity_type = 'fixed'
             and d.expires_on >= private.madrid_today()
        )
     );
$$;

-- Going online or becoming available needs the required documents. Going offline is always allowed,
-- and a trip already in progress is never affected.
create or replace function private.taxiya_require_current_documents()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (new.is_online is true or new.is_available is true)
     and not private.vehicle_has_current_required_documents(new.id) then
    raise exception 'DOCUMENTS_NOT_CURRENT' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

drop trigger if exists taxiya_require_current_documents on public.vehicles;
create trigger taxiya_require_current_documents
  before update of is_online, is_available on public.vehicles
  for each row
  when ((new.is_online is true and old.is_online is distinct from true) or (new.is_available is true and old.is_available is distinct from true))
  execute function private.taxiya_require_current_documents();

-- Daily: take vehicles without current required documents offline.
create or replace function private.expire_vehicles_missing_required_documents()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare affected integer;
begin
  update public.vehicles v
     set is_online = false, is_available = false, updated_at = now()
   where (v.is_online = true or v.is_available = true)
     and not private.vehicle_has_current_required_documents(v.id);
  get diagnostics affected = row_count;
  return affected;
end;
$$;

-- 7. Close old alerts as soon as a current approved replacement exists, and lift the automatic pause at once.
create or replace function private.lift_document_pause_if_clear(p_driver uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.driver_suspensions s
     set lifted_at = now(), lift_note = 'AUTO: documents are current again'
   where s.driver_id = p_driver and s.source = 'auto_documents' and s.lifted_at is null
     and not exists (select 1 from private.drivers_overdue_documents o where o.driver_id = p_driver);
end;
$$;

create or replace function private.taxiya_resolve_document_alerts()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.review_status = 'approved' and (new.validity_type = 'indefinite' or new.expires_on >= private.madrid_today()) then
    update public.driver_document_alerts a
       set resolved_at = now()
      from public.documents old_doc
     where a.document_id = old_doc.id
       and a.resolved_at is null
       and old_doc.owner_id = new.owner_id
       and old_doc.document_type = new.document_type
       and old_doc.vehicle_id is not distinct from new.vehicle_id
       and old_doc.id <> new.id;
    perform private.lift_document_pause_if_clear(new.owner_id);
  end if;
  return new;
end;
$$;

drop trigger if exists taxiya_resolve_document_alerts on public.documents;
create trigger taxiya_resolve_document_alerts
  after insert or update of review_status, expires_on on public.documents
  for each row execute function private.taxiya_resolve_document_alerts();

-- 8. Daily pause / lift. One open automatic pause per driver (unique index), safe if two runs overlap.
create or replace function private.sync_expired_document_suspensions()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  changed integer := 0;
  step integer;
  driver uuid;
begin
  perform pg_advisory_xact_lock(hashtext('taxiya_document_suspensions'));

  insert into public.driver_suspensions (driver_id, reason, note, created_by, source)
  select o.driver_id, 'expired_documents', 'AUTO: required documents expired more than 7 days ago', null, 'auto_documents'
    from private.drivers_overdue_documents o
  on conflict (driver_id) where source = 'auto_documents' and lifted_at is null do nothing;
  get diagnostics step = row_count;
  changed := changed + step;

  for driver in select s.driver_id from public.driver_suspensions s where s.source = 'auto_documents' and s.lifted_at is null loop
    perform private.lift_document_pause_if_clear(driver);
  end loop;

  -- Alerts for documents that no longer need attention.
  update public.driver_document_alerts a set resolved_at = now()
    from public.documents d
   where a.document_id = d.id and a.resolved_at is null
     and (d.review_status = 'rejected' or private.has_current_replacement(d.owner_id, d.vehicle_id, d.document_type, d.id));
  return changed;
end;
$$;

revoke all on function private.madrid_today() from public, anon, authenticated;
revoke all on function private.has_current_replacement(uuid, uuid, text, uuid) from public, anon, authenticated;
revoke all on function private.vehicle_has_current_required_documents(uuid) from public, anon, authenticated;
revoke all on function private.taxiya_require_current_documents() from public, anon, authenticated;
revoke all on function private.expire_vehicles_missing_required_documents() from public, anon, authenticated;
revoke all on function private.lift_document_pause_if_clear(uuid) from public, anon, authenticated;
revoke all on function private.taxiya_resolve_document_alerts() from public, anon, authenticated;
revoke all on function private.sync_expired_document_suspensions() from public, anon, authenticated;
revoke all on private.vehicles_overdue_documents from public, anon, authenticated;
revoke all on private.drivers_overdue_documents from public, anon, authenticated;

-- 9. Schedule (only where pg_cron exists, i.e. production). Spanish midnight is 22:00/23:00 UTC; the jobs run
-- after it, and every date is computed in Europe/Madrid, so the UTC hour does not change the business day.
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobname) from cron.job
     where jobname in ('taxiya-document-grace-suspensions', 'taxiya-required-documents-offline');
    perform cron.schedule('taxiya-required-documents-offline', '6 0 * * *', 'select private.expire_vehicles_missing_required_documents();');
    perform cron.schedule('taxiya-document-grace-suspensions', '20 0 * * *', 'select private.sync_expired_document_suspensions();');
  end if;
end;
$$;
