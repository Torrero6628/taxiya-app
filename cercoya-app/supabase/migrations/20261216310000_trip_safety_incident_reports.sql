-- TAXIYA: dedicated safety incident reports linked to a real trip.
create table if not exists public.trip_safety_reports (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips(id) on delete restrict,
  reporter_id uuid not null default auth.uid() references public.profiles(id) on delete restrict,
  incident_type text not null check (incident_type in (
    'unsafe_driving','harassment','accident','medical_emergency',
    'vehicle_problem','route_or_location','threat_or_violence','other'
  )),
  severity text not null default 'medium' check (severity in ('low','medium','high','critical')),
  description text not null check (length(btrim(description)) between 10 and 5000),
  incident_at timestamptz not null default now(),
  latitude double precision,
  longitude double precision,
  immediate_danger boolean not null default false,
  status text not null default 'open' check (status in ('open','reviewing','escalated','resolved','closed')),
  admin_notes text,
  assigned_admin_id uuid references public.profiles(id) on delete restrict,
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint trip_safety_reports_latitude_range check (latitude is null or latitude between -90 and 90),
  constraint trip_safety_reports_longitude_range check (longitude is null or longitude between -180 and 180),
  constraint trip_safety_reports_location_pair check ((latitude is null) = (longitude is null)),
  constraint trip_safety_reports_admin_notes_length check (admin_notes is null or length(admin_notes) <= 5000)
);

comment on table public.trip_safety_reports is
  'TAXIYA safety incidents reported by a passenger or assigned driver for a specific trip; separate from ordinary support requests.';
comment on column public.trip_safety_reports.immediate_danger is
  'Reporter indicates an immediate safety risk. This flag does not contact emergency services automatically.';

create index if not exists trip_safety_reports_trip_idx on public.trip_safety_reports(trip_id, created_at desc);
create index if not exists trip_safety_reports_reporter_idx on public.trip_safety_reports(reporter_id, created_at desc);
create index if not exists trip_safety_reports_admin_queue_idx on public.trip_safety_reports(status, severity, created_at desc);

alter table public.trip_safety_reports enable row level security;
alter table public.trip_safety_reports force row level security;

drop policy if exists "Trip participants can report safety incidents" on public.trip_safety_reports;
create policy "Trip participants can report safety incidents"
on public.trip_safety_reports for insert to authenticated
with check (
  reporter_id = (select auth.uid())
  and exists (
    select 1 from public.trips t
    where t.id = trip_id
      and ((select auth.uid()) = t.passenger_id or (select auth.uid()) = t.assigned_driver_id)
  )
);

drop policy if exists "Reporters and admins can read safety incidents" on public.trip_safety_reports;
create policy "Reporters and admins can read safety incidents"
on public.trip_safety_reports for select to authenticated
using (
  reporter_id = (select auth.uid())
  or (select private.taxiya_is_admin())
);

drop policy if exists "Admins can manage safety incident review" on public.trip_safety_reports;
create policy "Admins can manage safety incident review"
on public.trip_safety_reports for update to authenticated
using ((select private.taxiya_is_admin()))
with check (
  (select private.taxiya_is_admin())
  and status in ('open','reviewing','escalated','resolved','closed')
);

revoke all on public.trip_safety_reports from anon;
revoke insert, update, delete, truncate, references, trigger on public.trip_safety_reports from authenticated;
grant select on public.trip_safety_reports to authenticated;
grant insert (trip_id, incident_type, severity, description, incident_at, latitude, longitude, immediate_danger)
on public.trip_safety_reports to authenticated;
grant update (status, admin_notes, assigned_admin_id, resolved_at, updated_at)
on public.trip_safety_reports to authenticated;

create or replace function private.taxiya_guard_safety_report_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.id is distinct from old.id
     or new.trip_id is distinct from old.trip_id
     or new.reporter_id is distinct from old.reporter_id
     or new.incident_type is distinct from old.incident_type
     or new.severity is distinct from old.severity
     or new.description is distinct from old.description
     or new.incident_at is distinct from old.incident_at
     or new.latitude is distinct from old.latitude
     or new.longitude is distinct from old.longitude
     or new.immediate_danger is distinct from old.immediate_danger
     or new.created_at is distinct from old.created_at then
    raise exception 'Safety incident details are immutable after submission';
  end if;
  if new.status = 'resolved' and old.status <> 'resolved' then
    new.resolved_at := coalesce(new.resolved_at, now());
  elsif new.status <> 'resolved' then
    new.resolved_at := null;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trip_safety_reports_guard_update on public.trip_safety_reports;
create trigger trip_safety_reports_guard_update
before update on public.trip_safety_reports
for each row execute function private.taxiya_guard_safety_report_update();

revoke all on function private.taxiya_guard_safety_report_update() from public, anon, authenticated;
