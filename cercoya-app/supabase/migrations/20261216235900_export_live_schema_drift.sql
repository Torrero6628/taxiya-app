-- TAXIYA: export of schema objects that exist in the live database (CERCOYA-CORE)
-- but were created outside tracked migrations. Read from the live catalog on
-- 2026-12-18. Idempotent: on the live database this changes nothing; on a clean
-- database (CI, TAXIYA-TEST) it recreates the same objects so later migrations
-- (20261217200000, 20261218001000) apply. Platform objects (rls_auto_enable) and
-- the unused legacy cercoya_handle_new_user are intentionally not exported.

alter table public.vehicles add column if not exists equipment_verified_at timestamp with time zone;
alter table public.vehicles add column if not exists equipment_verified_by uuid;
alter table public.vehicles add column if not exists color text;
alter table public.vehicles add column if not exists equipment_verification_status text default 'not_required'::text not null;
alter table public.vehicles add column if not exists equipment_verification_notes text;
alter table public.trips add column if not exists driver_arrived_at timestamp with time zone;
alter table public.trips add column if not exists driver_arrival_accuracy_m numeric(7,2);
alter table public.trips add column if not exists passenger_boarding_confirmed_at timestamp with time zone;
alter table public.trips add column if not exists passenger_boarding_confirmed_by uuid;
alter table public.trips add column if not exists waiting_duration_seconds integer;
alter table public.trips add column if not exists trip_started_at timestamp with time zone;
alter table public.profiles add column if not exists email text;
alter table public.documents add column if not exists storage_path text;

do $drift$
begin
  if not exists (select 1 from pg_constraint where conname='vehicles_equipment_verified_by_fkey' and conrelid='public.vehicles'::regclass) then
    alter table public.vehicles add constraint vehicles_equipment_verified_by_fkey FOREIGN KEY (equipment_verified_by) REFERENCES auth.users(id) ON DELETE SET NULL;
  end if;
  if not exists (select 1 from pg_constraint where conname='trips_driver_arrival_accuracy_check' and conrelid='public.trips'::regclass) then
    alter table public.trips add constraint trips_driver_arrival_accuracy_check CHECK (((driver_arrival_accuracy_m IS NULL) OR ((driver_arrival_accuracy_m >= (0)::numeric) AND (driver_arrival_accuracy_m <= (1000)::numeric))));
  end if;
  if not exists (select 1 from pg_constraint where conname='trips_passenger_boarding_confirmed_by_fkey' and conrelid='public.trips'::regclass) then
    alter table public.trips add constraint trips_passenger_boarding_confirmed_by_fkey FOREIGN KEY (passenger_boarding_confirmed_by) REFERENCES auth.users(id) ON DELETE SET NULL;
  end if;
  if not exists (select 1 from pg_constraint where conname='trips_waiting_duration_nonnegative_check' and conrelid='public.trips'::regclass) then
    alter table public.trips add constraint trips_waiting_duration_nonnegative_check CHECK (((waiting_duration_seconds IS NULL) OR (waiting_duration_seconds >= 0)));
  end if;
  if not exists (select 1 from pg_constraint where conname='vehicles_equipment_verification_status_check' and conrelid='public.vehicles'::regclass) then
    alter table public.vehicles add constraint vehicles_equipment_verification_status_check CHECK ((equipment_verification_status = ANY (ARRAY['not_required'::text, 'pending'::text, 'verified'::text, 'rejected'::text])));
  end if;
  if not exists (select 1 from pg_constraint where conname='vehicles_equipment_verification_notes_length_check' and conrelid='public.vehicles'::regclass) then
    alter table public.vehicles add constraint vehicles_equipment_verification_notes_length_check CHECK (((equipment_verification_notes IS NULL) OR (length(equipment_verification_notes) <= 1000)));
  end if;
end
$drift$;

create table if not exists public.trip_completion_acts (
  id uuid not null default gen_random_uuid() primary key,
  trip_id uuid not null unique references public.trips(id) on delete restrict,
  passenger_id uuid not null references auth.users(id) on delete restrict,
  driver_id uuid not null references auth.users(id) on delete restrict,
  snapshot jsonb not null,
  content_sha256 text not null check (content_sha256 ~ '^[0-9a-f]{64}$'),
  driver_confirmed_at timestamp with time zone not null,
  passenger_confirmed_at timestamp with time zone,
  passenger_confirmed_by uuid references auth.users(id) on delete restrict,
  created_at timestamp with time zone not null default now(),
  constraint trip_act_passenger_ack_pair check (((passenger_confirmed_at is null) and (passenger_confirmed_by is null)) or ((passenger_confirmed_at is not null) and (passenger_confirmed_by = passenger_id)))
);
alter table public.trip_completion_acts enable row level security;
alter table public.trip_completion_acts force row level security;
revoke all on table public.trip_completion_acts from anon, authenticated;
grant select on table public.trip_completion_acts to authenticated;
drop policy if exists "Trip parties can read completion acts" on public.trip_completion_acts;
create policy "Trip parties can read completion acts" on public.trip_completion_acts
  for select to authenticated
  using (((select auth.uid()) = passenger_id) or ((select auth.uid()) = driver_id));

CREATE OR REPLACE FUNCTION public.get_admin_quality_overview()
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  result jsonb;
begin
  if auth.uid() is null or not private.taxiya_is_admin() then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;

  select jsonb_build_object(
    'ratings_total', (select count(*) from public.trip_ratings),
    'ratings_average', (select round(avg(stars)::numeric, 2) from public.trip_ratings),
    'ratings_low_1_2', (select count(*) from public.trip_ratings where stars <= 2),
    'ratings_five_star', (select count(*) from public.trip_ratings where stars = 5),
    'safety_open', (select count(*) from public.trip_safety_reports where status in ('open','reviewing','escalated')),
    'safety_immediate_danger_open', (select count(*) from public.trip_safety_reports where immediate_danger is true and status in ('open','reviewing','escalated')),
    'support_open', (select count(*) from public.support_requests where status not in ('resolved','closed')),
    'generated_at', now()
  ) into result;

  return result;
end;
$function$;

CREATE OR REPLACE FUNCTION private.guard_trip_completion_act_update()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
 if new.id is distinct from old.id or new.trip_id is distinct from old.trip_id or new.passenger_id is distinct from old.passenger_id
 or new.driver_id is distinct from old.driver_id or new.snapshot is distinct from old.snapshot
 or new.content_sha256 is distinct from old.content_sha256 or new.driver_confirmed_at is distinct from old.driver_confirmed_at
 or new.created_at is distinct from old.created_at then raise exception 'Trip act content and driver confirmation are immutable'; end if;
 if old.passenger_confirmed_at is not null then
   if new.passenger_confirmed_at is distinct from old.passenger_confirmed_at or new.passenger_confirmed_by is distinct from old.passenger_confirmed_by then raise exception 'Passenger act confirmation is immutable once recorded'; end if;
 elsif new.passenger_confirmed_at is not null and new.passenger_confirmed_by is distinct from old.passenger_id then raise exception 'Passenger confirmation must belong to the trip passenger'; end if;
 return new;
end;$function$;

CREATE OR REPLACE FUNCTION private.guard_trip_completion_act_delete()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin raise exception 'Trip completion acts cannot be deleted'; end;$function$;

CREATE OR REPLACE FUNCTION public.mark_driver_arrived(p_trip_id uuid, p_accuracy_m numeric)
 RETURNS timestamp with time zone
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare t public.trips%rowtype; distance_m double precision;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 if p_accuracy_m is null or p_accuracy_m < 0 or p_accuracy_m > 100 then
   raise exception 'GPS accuracy must be 100 metres or better';
 end if;
 select * into t from public.trips where id=p_trip_id and assigned_driver_id=auth.uid() for update;
 if not found then raise exception 'Trip not found or not assigned to this driver'; end if;
 if t.status <> 'driver_arriving' then raise exception 'Driver must be on the way to the pickup'; end if;
 if t.driver_arrived_at is not null then return t.driver_arrived_at; end if;
 if t.pickup_latitude is null or t.pickup_longitude is null then
   raise exception 'Pickup coordinates are missing; arrival cannot be GPS-verified';
 end if;
 if t.driver_latitude is null or t.driver_longitude is null or t.driver_location_updated_at is null
    or t.driver_location_updated_at < now() - interval '90 seconds' then
   raise exception 'Fresh driver GPS location is required';
 end if;
 distance_m := 6371000 * 2 * asin(sqrt(
   power(sin(radians(t.driver_latitude-t.pickup_latitude)/2),2)
   + cos(radians(t.pickup_latitude))*cos(radians(t.driver_latitude))
   * power(sin(radians(t.driver_longitude-t.pickup_longitude)/2),2)
 ));
 if distance_m > 150 then raise exception 'Driver is not within 150 metres of the pickup point'; end if;
 update public.trips set driver_arrived_at=now(),driver_arrival_accuracy_m=p_accuracy_m,updated_at=now()
 where id=p_trip_id;
 return now();
end;$function$;

CREATE OR REPLACE FUNCTION public.confirm_passenger_boarding(p_trip_id uuid)
 RETURNS timestamp with time zone
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare t public.trips%rowtype;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 select * into t from public.trips where id=p_trip_id and passenger_id=auth.uid() for update;
 if not found then raise exception 'Trip not found for this passenger'; end if;
 if t.status <> 'driver_arriving' then raise exception 'Boarding can only be confirmed before the trip starts'; end if;
 if t.driver_arrived_at is null then raise exception 'The driver has not confirmed arrival yet'; end if;
 if t.passenger_boarding_confirmed_at is not null then return t.passenger_boarding_confirmed_at; end if;
 update public.trips set passenger_boarding_confirmed_at=now(),passenger_boarding_confirmed_by=auth.uid(),
 waiting_duration_seconds=greatest(0,floor(extract(epoch from (now()-t.driver_arrived_at)))::integer),updated_at=now()
 where id=p_trip_id;
 return now();
end;$function$;

CREATE OR REPLACE FUNCTION public.confirm_trip_completion_act(p_trip_id uuid)
 RETURNS timestamp with time zone
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare act public.trip_completion_acts%rowtype;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 select a.* into act from public.trip_completion_acts a join public.trips t on t.id=a.trip_id
 where a.trip_id=p_trip_id and a.passenger_id=auth.uid() and t.status='completed' for update of a;
 if not found then raise exception 'Completed trip act not found for this passenger'; end if;
 if act.passenger_confirmed_at is not null then return act.passenger_confirmed_at; end if;
 update public.trip_completion_acts set passenger_confirmed_at=now(),passenger_confirmed_by=auth.uid() where id=act.id and passenger_confirmed_at is null;
 return now();
end;$function$;

drop trigger if exists guard_trip_completion_act_update on public.trip_completion_acts;
create trigger guard_trip_completion_act_update before update on public.trip_completion_acts for each row execute function private.guard_trip_completion_act_update();
drop trigger if exists guard_trip_completion_act_delete on public.trip_completion_acts;
create trigger guard_trip_completion_act_delete before delete on public.trip_completion_acts for each row execute function private.guard_trip_completion_act_delete();

revoke all on function public.get_admin_quality_overview() from public, anon;
grant execute on function public.get_admin_quality_overview() to authenticated, service_role;
revoke all on function public.mark_driver_arrived(uuid, numeric) from public, anon;
grant execute on function public.mark_driver_arrived(uuid, numeric) to authenticated, service_role;
revoke all on function public.confirm_passenger_boarding(uuid) from public, anon;
grant execute on function public.confirm_passenger_boarding(uuid) to authenticated, service_role;
revoke all on function public.confirm_trip_completion_act(uuid) from public, anon;
grant execute on function public.confirm_trip_completion_act(uuid) to authenticated, service_role;
