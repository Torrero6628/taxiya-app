-- Exported from the live Supabase project (applied directly, not previously in GitHub).
-- TAXIYA in-app driver document expiry alerts.
create table if not exists public.driver_document_alerts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  document_id uuid not null references public.documents(id) on delete cascade,
  alert_type text not null check (alert_type in ('expires_30', 'expires_15', 'expires_7', 'expired')),
  expires_on date not null,
  created_at timestamptz not null default now(),
  read_at timestamptz,
  constraint driver_document_alerts_once_per_stage unique (document_id, alert_type)
);

create index if not exists driver_document_alerts_owner_created_idx
  on public.driver_document_alerts (owner_id, created_at desc);

alter table public.driver_document_alerts enable row level security;

drop policy if exists "Drivers read their own document alerts" on public.driver_document_alerts;
create policy "Drivers read their own document alerts"
  on public.driver_document_alerts
  for select
  to authenticated
  using ((select auth.uid()) = owner_id);

revoke all on public.driver_document_alerts from anon, authenticated;
grant select on public.driver_document_alerts to authenticated;

create or replace function private.generate_driver_document_expiry_alerts()
returns integer
language plpgsql
security definer
set search_path = ''
as $function$
declare
  inserted_count integer;
begin
  insert into public.driver_document_alerts (owner_id, document_id, alert_type, expires_on)
  select d.owner_id, d.id, stage.alert_type, d.expires_on
    from public.documents d
    cross join lateral (
      values
        ('expires_30'::text, 30),
        ('expires_15'::text, 15),
        ('expires_7'::text, 7)
    ) as stage(alert_type, days_before)
   where d.validity_type = 'fixed'
     and d.expires_on = (current_date + stage.days_before)
     and d.review_status in ('approved', 'pending')
     and d.document_type in ('driving_license', 'insurance', 'itv', 'taxi_license', 'vtc_authorization')
  on conflict (document_id, alert_type) do nothing;

  get diagnostics inserted_count = row_count;

  insert into public.driver_document_alerts (owner_id, document_id, alert_type, expires_on)
  select d.owner_id, d.id, 'expired', d.expires_on
    from public.documents d
   where d.validity_type = 'fixed'
     and d.expires_on < current_date
     and d.review_status in ('approved', 'pending')
     and d.document_type in ('driving_license', 'insurance', 'itv', 'taxi_license', 'vtc_authorization')
  on conflict (document_id, alert_type) do nothing;

  get diagnostics inserted_count = row_count;
  return inserted_count;
end;
$function$;

revoke all on function private.generate_driver_document_expiry_alerts() from public, anon, authenticated, service_role;

do $schedule$
begin
  if exists (select 1 from pg_namespace where nspname = 'cron')
     and to_regclass('cron.job') is not null then
    perform cron.unschedule(jobid)
      from cron.job
     where jobname = 'taxiya-driver-document-expiry-alerts';
    perform cron.schedule(
      'taxiya-driver-document-expiry-alerts',
      '10 0 * * *',
      'select private.generate_driver_document_expiry_alerts();'
    );
  end if;
end;
$schedule$;
