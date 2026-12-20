-- TAXIYA: real-life taxi flow without a connected taximeter.
-- 1) The driver may confirm passenger boarding when starting the ride.
-- 2) A taxi ride may start when no taximeter device is registered for the vehicle
--    (if one is registered, the official checks still apply).
-- 3) The driver types the final amount shown on the car's taximeter;
--    the 5% commission is calculated from that amount.

alter table public.trips drop constraint if exists trips_fare_source_check;
alter table public.trips add constraint trips_fare_source_check
  check (fare_source is null or fare_source = any (array['server_vtc_quote','verified_taximeter','driver_entered_meter']));

create or replace function public.update_driver_trip_status(p_trip_id uuid, p_new_status text)
 returns text
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare t public.trips%rowtype;
begin
  if auth.uid() is not null and not exists (
    select 1 from public.profiles p where p.id=auth.uid() and p.role='driver'
  ) then
    raise exception 'Driver profile required' using errcode='42501';
  end if;
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 if p_new_status not in ('driver_arriving','in_progress') then
   raise exception 'Invalid trip status; completion requires fare settlement';
 end if;
 perform pg_advisory_xact_lock(7242026,41004);
 select * into t from public.trips where id=p_trip_id and assigned_driver_id=auth.uid() for update;
 if not found then raise exception 'Trip not found or not assigned to this driver'; end if;
 if t.status='accepted' and p_new_status='driver_arriving' then
   update public.trips set status='driver_arriving',updated_at=now() where id=p_trip_id;
 elsif t.status='driver_arriving' and p_new_status='in_progress' then
   if t.driver_arrived_at is null then raise exception 'Confirm GPS arrival before starting the trip'; end if;
   if t.passenger_boarding_confirmed_at is null then
     update public.trips set passenger_boarding_confirmed_at=now(), passenger_boarding_confirmed_by=auth.uid(),
       waiting_duration_seconds=greatest(0,floor(extract(epoch from (now()-t.driver_arrived_at)))::integer)
      where id=p_trip_id;
   end if;
   update public.trips set status='in_progress',trip_started_at=coalesce(trip_started_at,now()),updated_at=now() where id=p_trip_id;
 else
   raise exception 'Invalid trip status transition';
 end if;
 return p_new_status;
end;$function$;

create or replace function public.require_taximeter_before_taxi_trip_start()
 returns trigger
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare meter_row record; vehicle_row record; tariff_row record;
begin
  if new.service_type<>'taxi' or new.status<>'in_progress' then return new; end if;
  if tg_op='UPDATE' and old.status='in_progress' and old.assigned_vehicle_id is not distinct from new.assigned_vehicle_id
    and old.assigned_driver_id is not distinct from new.assigned_driver_id and old.service_type is not distinct from new.service_type then return new; end if;
  if new.assigned_vehicle_id is null or new.assigned_driver_id is null then raise exception 'A verified taxi vehicle and driver are required before starting the trip'; end if;
  select v.id,v.driver_id,v.service_type,v.verification_status,v.service_province,v.service_autonomous_community,v.service_area
    into vehicle_row from public.vehicles v where v.id=new.assigned_vehicle_id;
  if not found or vehicle_row.driver_id is distinct from new.assigned_driver_id or vehicle_row.service_type<>'taxi' or vehicle_row.verification_status<>'approved' then
    raise exception 'Taxi vehicle is not approved for this driver';
  end if;
  select d.id,d.active_trip_id,d.tariff_id into meter_row from public.taximeter_devices d
   where d.vehicle_id=new.assigned_vehicle_id and d.is_active=true for update;
  -- No connected taximeter: the driver enters the amount from the car's own taximeter at the end.
  if not found then return new; end if;
  if meter_row.active_trip_id is not null and meter_row.active_trip_id is distinct from new.id then raise exception 'This taximeter is already assigned to another active trip'; end if;
  if not exists(select 1 from public.taximeter_device_tariffs dt where dt.device_id=meter_row.id) then raise exception 'An official active tariff package must be assigned to this taximeter before starting a taxi trip'; end if;
  select x.* into tariff_row from public.taxi_meter_tariffs x join public.taximeter_device_tariffs dt on dt.tariff_id=x.id
   where dt.device_id=meter_row.id and x.status='active' and x.currency='EUR'
     and x.effective_from <= (now() at time zone 'Europe/Madrid')::date
     and (x.effective_to is null or x.effective_to >= (now() at time zone 'Europe/Madrid')::date)
     and lower(btrim(x.province))=lower(btrim(coalesce(vehicle_row.service_province,'')))
     and (x.jurisdiction_type='province'
       or (x.jurisdiction_type='municipality' and (lower(btrim(x.jurisdiction_name))=lower(btrim(coalesce(vehicle_row.service_area,''))) or exists (select 1 from public.taxi_meter_tariff_coverage c where c.tariff_id=x.id and lower(btrim(c.province))=lower(btrim(coalesce(vehicle_row.service_province,''))) and lower(btrim(c.municipality))=lower(btrim(coalesce(vehicle_row.service_area,''))))))
       or (x.jurisdiction_type='autonomous_community' and lower(btrim(x.jurisdiction_name))=lower(btrim(coalesce(vehicle_row.service_autonomous_community,'')))));
  if not found then raise exception 'Assigned taximeter tariff is not active for the vehicle territory today'; end if;
  return new;
end; $function$;

-- Driver records the amount shown on the car's taximeter (max 1000 EUR).
create or replace function public.set_driver_trip_fare(p_trip_id uuid, p_fare_cents integer)
 returns boolean
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare t public.trips%rowtype;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if not exists (select 1 from public.profiles p where p.id=auth.uid() and p.role='driver') then
    raise exception 'Driver profile required' using errcode='42501';
  end if;
  if p_fare_cents is null or p_fare_cents < 100 or p_fare_cents > 100000 then
    raise exception 'Fare must be between 1 and 1000 EUR';
  end if;
  select * into t from public.trips where id=p_trip_id and assigned_driver_id=auth.uid() for update;
  if not found then raise exception 'Trip not found or not assigned to this driver'; end if;
  if t.service_type<>'taxi' or t.status<>'in_progress' or t.final_fare_cents is not null then
    raise exception 'Only an unfinished in-progress taxi trip accepts a fare';
  end if;
  if t.fare_source='verified_taximeter' then raise exception 'This trip already has a verified taximeter reading'; end if;
  update public.trips set meter_final_fare_cents=p_fare_cents, fare_source='driver_entered_meter',
    meter_verified_at=null, meter_source='driver_entered', updated_at=now()
   where id=p_trip_id;
  return true;
end;$function$;
revoke all on function public.set_driver_trip_fare(uuid, integer) from public, anon;
grant execute on function public.set_driver_trip_fare(uuid, integer) to authenticated, service_role;

-- complete_driver_trip: accept the driver-entered taximeter amount for taxi rides.
do $$
declare def text;
begin
  def := pg_get_functiondef('public.complete_driver_trip(uuid)'::regprocedure);
  if position('driver_entered_meter' in def) = 0 then
    def := replace(def,
      'if trip_row.service_type=''taxi'' then
    if trip_row.fare_source<>''verified_taximeter''',
      'if trip_row.service_type=''taxi'' then
    if trip_row.fare_source=''driver_entered_meter'' and trip_row.meter_final_fare_cents between 100 and 100000 then
      null;
    elsif trip_row.fare_source is distinct from ''verified_taximeter''');
    if position('driver_entered_meter' in def) = 0 then raise exception 'complete_driver_trip patch did not apply'; end if;
    execute def;
  end if;
end $$;

notify pgrst, 'reload schema';
