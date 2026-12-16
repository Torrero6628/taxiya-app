-- Match every dispatched and accepted trip to declared vehicle capacity and equipment.
alter table public.vehicles
  add column if not exists passenger_capacity integer,
  add column if not exists suitcase_capacity integer,
  add column if not exists hand_luggage_capacity integer,
  add column if not exists extra_luggage_capacity integer,
  add column if not exists accepts_pets boolean not null default false,
  add column if not exists child_seat_types text[] not null default '{}'::text[];

alter table public.vehicles
  drop constraint if exists vehicles_passenger_capacity_range,
  add constraint vehicles_passenger_capacity_range check (passenger_capacity is null or passenger_capacity between 1 and 8),
  drop constraint if exists vehicles_suitcase_capacity_range,
  add constraint vehicles_suitcase_capacity_range check (suitcase_capacity is null or suitcase_capacity between 0 and 12),
  drop constraint if exists vehicles_hand_luggage_capacity_range,
  add constraint vehicles_hand_luggage_capacity_range check (hand_luggage_capacity is null or hand_luggage_capacity between 0 and 12),
  drop constraint if exists vehicles_extra_luggage_capacity_range,
  add constraint vehicles_extra_luggage_capacity_range check (extra_luggage_capacity is null or extra_luggage_capacity between 0 and 12),
  drop constraint if exists vehicles_child_seat_types_valid,
  add constraint vehicles_child_seat_types_valid check (child_seat_types <@ array['infant','child','booster']::text[]);

comment on column public.vehicles.passenger_capacity is 'Maximum passengers excluding the driver; must be declared before receiving trip offers.';
comment on column public.vehicles.suitcase_capacity is 'Maximum standard suitcases that fit in this vehicle.';
comment on column public.vehicles.hand_luggage_capacity is 'Maximum hand-luggage items that fit in this vehicle.';
comment on column public.vehicles.extra_luggage_capacity is 'Maximum oversized luggage items that fit in this vehicle.';
comment on column public.vehicles.accepts_pets is 'Whether this vehicle and driver accept pets.';
comment on column public.vehicles.child_seat_types is 'Declared available child seat types: infant, child, booster.';

create or replace function private.vehicle_matches_trip(v public.vehicles, t public.trips)
returns boolean
language sql
immutable
security invoker
set search_path = ''
as $$
  select
    v.passenger_capacity is not null
    and v.passenger_capacity >= t.passenger_count
    and v.suitcase_capacity is not null
    and v.suitcase_capacity >= t.suitcase_count
    and v.hand_luggage_capacity is not null
    and v.hand_luggage_capacity >= t.hand_luggage_count
    and v.extra_luggage_capacity is not null
    and v.extra_luggage_capacity >= t.extra_luggage_count
    and (not t.has_pet or v.accepts_pets)
    and (t.child_seat_type = 'none' or t.child_seat_type = any(v.child_seat_types));
$$;
revoke all on function private.vehicle_matches_trip(public.vehicles, public.trips) from public, anon, authenticated;

create or replace function public.dispatch_next_trip_offer(p_trip_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  selected_trip public.trips%rowtype;
  candidate record;
begin
  select t.* into selected_trip
    from public.trips t
   where t.id = p_trip_id
     and t.status = 'requested'
     and t.assigned_driver_id is null
     and t.assigned_vehicle_id is null
   for update;

  if not found then return false; end if;

  update public.trip_driver_offers o
     set status = 'expired', responded_at = now()
   where o.trip_id = p_trip_id and o.status = 'pending' and o.expires_at <= now();

  if exists (
    select 1 from public.trip_driver_offers o
     where o.trip_id = p_trip_id and o.status = 'pending' and o.expires_at > now()
  ) then return false; end if;

  select v.id as vehicle_id, v.driver_id,
         6371000 * 2 * asin(sqrt(
           power(sin(radians((l.latitude - selected_trip.pickup_latitude) / 2)), 2)
           + cos(radians(selected_trip.pickup_latitude)) * cos(radians(l.latitude))
           * power(sin(radians((l.longitude - selected_trip.pickup_longitude) / 2)), 2)
         )) as distance_meters
    into candidate
    from public.vehicles v
    join public.profiles p on p.id = v.driver_id
    join public.vehicle_locations l on l.vehicle_id = v.id and l.driver_id = v.driver_id
   where v.verification_status = 'approved'
     and v.is_online = true
     and v.is_available = true
     and v.service_type = selected_trip.service_type
     and private.vehicle_has_current_authorization(v.id)
     and private.vehicle_matches_trip(v, selected_trip)
     and lower(btrim(v.service_province)) = lower(btrim(selected_trip.pickup_province))
     and p.role = 'driver'
     and l.updated_at >= now() - interval '120 seconds'
     and selected_trip.pickup_latitude is not null
     and selected_trip.pickup_longitude is not null
     and selected_trip.pickup_province is not null
     and not exists (
       select 1 from public.trips active
        where active.assigned_driver_id = v.driver_id
          and active.status in ('accepted','driver_arriving','in_progress')
     )
     and not exists (
       select 1 from public.trip_driver_offers prior
        where prior.trip_id = p_trip_id and prior.driver_id = v.driver_id
     )
     and not exists (
       select 1 from public.trip_driver_offers other_pending
        where other_pending.driver_id = v.driver_id
          and other_pending.status = 'pending' and other_pending.expires_at > now()
     )
   order by distance_meters asc, v.driver_id, v.id
   limit 1;

  if not found or candidate.distance_meters > 25000 then return false; end if;

  update public.trip_driver_offers
     set status = 'expired', responded_at = now()
   where driver_id = candidate.driver_id and status = 'pending' and expires_at <= now();

  insert into public.trip_driver_offers
    (trip_id, driver_id, vehicle_id, status, offered_at, expires_at)
  values
    (p_trip_id, candidate.driver_id, candidate.vehicle_id, 'pending', now(), now() + interval '2 minutes');
  return true;
exception when unique_violation then
  return false;
end;
$function$;

create or replace function public.accept_trip_request(p_trip_id uuid, p_vehicle_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  current_driver uuid := auth.uid();
  selected_vehicle public.vehicles%rowtype;
  selected_trip public.trips%rowtype;
  selected_offer public.trip_driver_offers%rowtype;
  vehicle_latitude double precision;
  vehicle_longitude double precision;
  distance_meters double precision;
begin
  if current_driver is null then raise exception 'Authentication required'; end if;

  select t.* into selected_trip
    from public.trips t
   where t.id = p_trip_id and t.status = 'requested'
     and t.assigned_driver_id is null and t.assigned_vehicle_id is null
   for update;
  if not found then raise exception 'Trip request is no longer available'; end if;

  select o.* into selected_offer
    from public.trip_driver_offers o
   where o.trip_id = p_trip_id and o.driver_id = current_driver
     and o.vehicle_id = p_vehicle_id and o.status = 'pending' and o.expires_at > now()
   for update;
  if not found then perform public.dispatch_next_trip_offer(p_trip_id); return false; end if;

  perform 1 from public.profiles p where p.id = current_driver and p.role = 'driver' for update;
  if not found then raise exception 'Driver profile required'; end if;

  if exists (
    select 1 from public.trips active
     where active.assigned_driver_id = current_driver
       and active.status in ('accepted','driver_arriving','in_progress')
  ) then raise exception 'Driver already has an active trip'; end if;

  select v.* into selected_vehicle
    from public.vehicles v
   where v.id = p_vehicle_id and v.driver_id = current_driver
     and v.verification_status = 'approved' and v.is_online = true and v.is_available = true
     and v.service_type = selected_trip.service_type
     and private.vehicle_matches_trip(v, selected_trip)
     and exists (
       select 1 from public.vehicle_authorizations a
       join public.documents d on d.id = a.document_id
       where a.vehicle_id = v.id and a.owner_id = v.driver_id
         and a.service_type = v.service_type and a.review_status = 'approved'
         and (a.fecha_caducidad is null or a.fecha_caducidad >= current_date)
         and d.review_status = 'approved'
         and d.document_type = case v.service_type when 'taxi' then 'taxi_license' when 'vtc' then 'vtc_authorization' else '' end
     )
     and lower(btrim(v.service_province)) = lower(btrim(selected_trip.pickup_province))
   for update;
  if not found then raise exception 'Vehicle does not meet the trip capacity or equipment requirements'; end if;

  if selected_trip.pickup_latitude is null or selected_trip.pickup_longitude is null then
    raise exception 'Trip pickup GPS coordinates are required';
  end if;

  select l.latitude, l.longitude into vehicle_latitude, vehicle_longitude
    from public.vehicle_locations l
   where l.vehicle_id = selected_vehicle.id and l.driver_id = current_driver
     and l.updated_at >= now() - interval '120 seconds';
  if not found then raise exception 'A fresh driver GPS position is required to accept this trip'; end if;

  distance_meters := 6371000 * 2 * asin(sqrt(
    power(sin(radians((vehicle_latitude - selected_trip.pickup_latitude) / 2)), 2)
    + cos(radians(selected_trip.pickup_latitude)) * cos(radians(vehicle_latitude))
    * power(sin(radians((vehicle_longitude - selected_trip.pickup_longitude) / 2)), 2)
  ));
  if distance_meters > 25000 then raise exception 'Pickup is outside the 25 km acceptance radius'; end if;

  update public.trips
     set assigned_driver_id = current_driver, assigned_vehicle_id = selected_vehicle.id,
         status = 'accepted', accepted_at = now(), updated_at = now()
   where id = p_trip_id and status = 'requested'
     and assigned_driver_id is null and assigned_vehicle_id is null;
  if not found then raise exception 'Trip request was already accepted'; end if;

  update public.vehicles set is_available = false, updated_at = now()
   where id = selected_vehicle.id and driver_id = current_driver;
  if not found then raise exception 'Vehicle availability changed; retry the request'; end if;

  update public.trip_driver_offers
     set status = case when id = selected_offer.id then 'accepted' else 'superseded' end,
         responded_at = now()
   where driver_id = current_driver and status = 'pending';
  return true;
end;
$function$;

create or replace function public.get_my_trip_offers()
returns table(
  offer_id uuid, trip_id uuid, vehicle_id uuid, expires_at timestamptz,
  service_type text, pickup_address text, destination_address text,
  pickup_province text, requested_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $function$
declare
  current_driver uuid := auth.uid();
  waiting_trip record;
begin
  if current_driver is null then raise exception 'Authentication required'; end if;
  if not exists (select 1 from public.profiles p where p.id = current_driver and p.role = 'driver') then
    raise exception 'Driver profile required';
  end if;

  for waiting_trip in
    select t.id
      from public.trips t
     where t.status = 'requested' and t.assigned_driver_id is null and t.assigned_vehicle_id is null
       and exists (
         select 1 from public.vehicles v
          where v.driver_id = current_driver and v.verification_status = 'approved'
            and v.is_online = true and v.is_available = true and v.service_type = t.service_type
            and lower(btrim(v.service_province)) = lower(btrim(t.pickup_province))
            and private.vehicle_has_current_authorization(v.id)
            and private.vehicle_matches_trip(v, t)
       )
     order by t.requested_at asc limit 50
  loop
    perform public.dispatch_next_trip_offer(waiting_trip.id);
  end loop;

  return query
    select o.id, t.id, o.vehicle_id, o.expires_at, t.service_type,
           t.pickup_address, t.destination_address, t.pickup_province, t.requested_at
      from public.trip_driver_offers o
      join public.trips t on t.id = o.trip_id
      join public.vehicles v on v.id = o.vehicle_id
      join public.vehicle_locations l on l.vehicle_id = v.id and l.driver_id = current_driver
     where o.driver_id = current_driver and o.status = 'pending' and o.expires_at > now()
       and t.status = 'requested' and t.assigned_driver_id is null and t.assigned_vehicle_id is null
       and v.driver_id = current_driver and v.verification_status = 'approved'
       and v.is_online = true and v.is_available = true and v.service_type = t.service_type
       and private.vehicle_matches_trip(v, t)
       and private.vehicle_has_current_authorization(v.id)
       and lower(btrim(v.service_province)) = lower(btrim(t.pickup_province))
       and l.updated_at >= now() - interval '120 seconds'
     order by o.offered_at asc;
end;
$function$;