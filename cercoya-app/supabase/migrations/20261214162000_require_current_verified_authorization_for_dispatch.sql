create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create or replace function private.vehicle_has_current_authorization(p_vehicle_id uuid)
returns boolean
language sql
stable
security definer
set search_path to ''
as $function$
  select exists (
    select 1
      from public.vehicles v
      join public.vehicle_authorizations a
        on a.vehicle_id = v.id
       and a.owner_id = v.driver_id
       and a.service_type = v.service_type
      join public.documents d
        on d.id = a.document_id
       and d.review_status = 'approved'
     where v.id = p_vehicle_id
       and a.review_status = 'approved'
       and (a.fecha_caducidad is null or a.fecha_caducidad >= current_date)
       and d.document_type = case v.service_type
         when 'taxi' then 'taxi_license'
         when 'vtc' then 'vtc_authorization'
         else ''
       end
  );
$function$;
revoke all on function private.vehicle_has_current_authorization(uuid) from public, anon, authenticated;

create or replace function private.enforce_current_authorization_before_vehicle_approval()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
begin
  if new.verification_status = 'approved'
     and not private.vehicle_has_current_authorization(new.id) then
    raise exception 'Vehicle approval requires a current, approved official Taxi/VTC authorization and approved permit scan'
      using errcode = '23514';
  end if;
  return new;
end;
$function$;
revoke all on function private.enforce_current_authorization_before_vehicle_approval() from public, anon, authenticated;

drop trigger if exists require_current_authorization_before_vehicle_approval on public.vehicles;
create trigger require_current_authorization_before_vehicle_approval
  before insert or update of verification_status, service_type, driver_id
  on public.vehicles
  for each row
  execute function private.enforce_current_authorization_before_vehicle_approval();

CREATE OR REPLACE FUNCTION public.accept_trip_request(p_trip_id uuid, p_vehicle_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  current_driver uuid := auth.uid();
  selected_vehicle public.vehicles%rowtype;
  selected_trip public.trips%rowtype;
  selected_offer public.trip_driver_offers%rowtype;
  vehicle_latitude double precision;
  vehicle_longitude double precision;
  distance_meters double precision;
begin
  if current_driver is null then
    raise exception 'Authentication required';
  end if;

  select t.* into selected_trip
    from public.trips t
   where t.id = p_trip_id
     and t.status = 'requested'
     and t.assigned_driver_id is null
     and t.assigned_vehicle_id is null
   for update;

  if not found then
    raise exception 'Trip request is no longer available';
  end if;

  select o.* into selected_offer
    from public.trip_driver_offers o
   where o.trip_id = p_trip_id
     and o.driver_id = current_driver
     and o.vehicle_id = p_vehicle_id
     and o.status = 'pending'
     and o.expires_at > now()
   for update;

  if not found then
    perform public.dispatch_next_trip_offer(p_trip_id);
    return false;
  end if;

  perform 1
    from public.profiles p
   where p.id = current_driver and p.role = 'driver'
   for update;
  if not found then
    raise exception 'Driver profile required';
  end if;

  if exists (
    select 1 from public.trips active
     where active.assigned_driver_id = current_driver
       and active.status in ('accepted','driver_arriving','in_progress')
  ) then
    raise exception 'Driver already has an active trip';
  end if;

  select v.* into selected_vehicle
    from public.vehicles v
   where v.id = p_vehicle_id
     and v.driver_id = current_driver
     and v.verification_status = 'approved'
     and v.is_online = true
     and v.is_available = true
     and v.service_type = selected_trip.service_type
     and exists (
       select 1
         from public.vehicle_authorizations a
         join public.documents d on d.id = a.document_id
        where a.vehicle_id = v.id
          and a.owner_id = v.driver_id
          and a.service_type = v.service_type
          and a.review_status = 'approved'
          and (a.fecha_caducidad is null or a.fecha_caducidad >= current_date)
          and d.review_status = 'approved'
          and d.document_type = case v.service_type
            when 'taxi' then 'taxi_license'
            when 'vtc' then 'vtc_authorization'
            else ''
          end
     )
     and lower(btrim(v.service_province)) = lower(btrim(selected_trip.pickup_province))
   for update;

  if not found then
    raise exception 'Vehicle is not approved, online, available or compatible with this trip';
  end if;

  if selected_trip.pickup_latitude is null or selected_trip.pickup_longitude is null then
    raise exception 'Trip pickup GPS coordinates are required';
  end if;

  select l.latitude, l.longitude into vehicle_latitude, vehicle_longitude
    from public.vehicle_locations l
   where l.vehicle_id = selected_vehicle.id
     and l.driver_id = current_driver
     and l.updated_at >= now() - interval '120 seconds';

  if not found then
    raise exception 'A fresh driver GPS position is required to accept this trip';
  end if;

  distance_meters := 6371000 * 2 * asin(sqrt(
    power(sin(radians((vehicle_latitude - selected_trip.pickup_latitude) / 2)), 2)
    + cos(radians(selected_trip.pickup_latitude)) * cos(radians(vehicle_latitude))
    * power(sin(radians((vehicle_longitude - selected_trip.pickup_longitude) / 2)), 2)
  ));

  if distance_meters > 25000 then
    raise exception 'Pickup is outside the 25 km acceptance radius';
  end if;

  update public.trips
     set assigned_driver_id = current_driver,
         assigned_vehicle_id = selected_vehicle.id,
         status = 'accepted',
         accepted_at = now(),
         updated_at = now()
   where id = p_trip_id
     and status = 'requested'
     and assigned_driver_id is null
     and assigned_vehicle_id is null;

  if not found then
    raise exception 'Trip request was already accepted';
  end if;

  update public.vehicles
     set is_available = false, updated_at = now()
   where id = selected_vehicle.id and driver_id = current_driver;

  if not found then
    raise exception 'Vehicle availability changed; retry the request';
  end if;

  update public.trip_driver_offers
     set status = case when id = selected_offer.id then 'accepted' else 'superseded' end,
         responded_at = now()
   where driver_id = current_driver and status = 'pending';

  return true;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.dispatch_next_trip_offer(p_trip_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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

  if not found then
    return false;
  end if;

  update public.trip_driver_offers o
     set status = 'expired', responded_at = now()
   where o.trip_id = p_trip_id
     and o.status = 'pending'
     and o.expires_at <= now();

  if exists (
    select 1 from public.trip_driver_offers o
     where o.trip_id = p_trip_id and o.status = 'pending'
       and o.expires_at > now()
  ) then
    return false;
  end if;

  select v.id as vehicle_id, v.driver_id,
         6371000 * 2 * asin(sqrt(
           power(sin(radians((l.latitude - selected_trip.pickup_latitude) / 2)), 2)
           + cos(radians(selected_trip.pickup_latitude)) * cos(radians(l.latitude))
           * power(sin(radians((l.longitude - selected_trip.pickup_longitude) / 2)), 2)
         )) as distance_meters
    into candidate
    from public.vehicles v
    join public.profiles p on p.id = v.driver_id
    join public.vehicle_locations l
      on l.vehicle_id = v.id and l.driver_id = v.driver_id
   where v.verification_status = 'approved'
     and v.is_online = true
     and v.is_available = true
     and v.service_type = selected_trip.service_type
     and exists (
       select 1
         from public.vehicle_authorizations a
         join public.documents d on d.id = a.document_id
        where a.vehicle_id = v.id
          and a.owner_id = v.driver_id
          and a.service_type = v.service_type
          and a.review_status = 'approved'
          and (a.fecha_caducidad is null or a.fecha_caducidad >= current_date)
          and d.review_status = 'approved'
          and d.document_type = case v.service_type
            when 'taxi' then 'taxi_license'
            when 'vtc' then 'vtc_authorization'
            else ''
          end
     )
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
          and other_pending.status = 'pending'
          and other_pending.expires_at > now()
     )
   order by distance_meters asc, v.driver_id, v.id
   limit 1;

  if not found then
    return false;
  end if;
  if candidate.distance_meters > 25000 then
    return false;
  end if;

  -- A previous offer to this driver may have timed out on another request.
  -- Expire it before the per-driver unique pending constraint is exercised.
  update public.trip_driver_offers
     set status = 'expired', responded_at = now()
   where driver_id = candidate.driver_id
     and status = 'pending'
     and expires_at <= now();

  insert into public.trip_driver_offers
    (trip_id, driver_id, vehicle_id, status, offered_at, expires_at)
  values
    (p_trip_id, candidate.driver_id, candidate.vehicle_id,
     'pending', now(), now() + interval '2 minutes');

  return true;
exception
  when unique_violation then
    -- Another request may win this driver's pending-offer slot concurrently.
    -- Keep this passenger request waiting; the next poll dispatches its next candidate.
    return false;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.get_my_trip_offers()
 RETURNS TABLE(offer_id uuid, trip_id uuid, vehicle_id uuid, expires_at timestamp with time zone, service_type text, pickup_address text, destination_address text, pickup_province text, requested_at timestamp with time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  current_driver uuid := auth.uid();
begin
  if current_driver is null then
    raise exception 'Authentication required';
  end if;

  if not exists (
    select 1 from public.profiles p
     where p.id = current_driver and p.role = 'driver'
  ) then
    raise exception 'Driver profile required';
  end if;

  return query
    select o.id, t.id, o.vehicle_id, o.expires_at,
           t.service_type, t.pickup_address, t.destination_address,
           t.pickup_province, t.requested_at
      from public.trip_driver_offers o
      join public.trips t on t.id = o.trip_id
      join public.vehicles v on v.id = o.vehicle_id
      join public.vehicle_locations l
        on l.vehicle_id = v.id
       and l.driver_id = current_driver
     where o.driver_id = current_driver
       and o.status = 'pending'
       and o.expires_at > now()
       and t.status = 'requested'
       and t.assigned_driver_id is null
       and t.assigned_vehicle_id is null
       and v.driver_id = current_driver
       and v.verification_status = 'approved'
       and v.is_online = true
       and v.is_available = true
       and v.service_type = t.service_type
       and exists (
       select 1
         from public.vehicle_authorizations a
         join public.documents d on d.id = a.document_id
        where a.vehicle_id = v.id
          and a.owner_id = v.driver_id
          and a.service_type = v.service_type
          and a.review_status = 'approved'
          and (a.fecha_caducidad is null or a.fecha_caducidad >= current_date)
          and d.review_status = 'approved'
          and d.document_type = case v.service_type
            when 'taxi' then 'taxi_license'
            when 'vtc' then 'vtc_authorization'
            else ''
          end
     )
       and lower(btrim(v.service_province)) = lower(btrim(t.pickup_province))
       and l.updated_at >= now() - interval '120 seconds'
     order by o.offered_at asc;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.set_vehicle_availability(p_vehicle_id uuid, p_is_available boolean)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  changed boolean;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  update public.vehicles v
     set is_available = p_is_available,
         is_online = p_is_available,
         updated_at = now()
   where v.id = p_vehicle_id
     and v.driver_id = auth.uid()
     and v.verification_status = 'approved'
     and (not p_is_available or private.vehicle_has_current_authorization(v.id))
     and (
       p_is_available = false
       or not exists (
         select 1
           from public.trips active_trip
          where active_trip.assigned_driver_id = auth.uid()
            and active_trip.status in ('accepted', 'driver_arriving', 'in_progress')
       )
     );

  changed := found;

  if changed and not p_is_available then
    delete from public.vehicle_locations
     where vehicle_id = p_vehicle_id
       and driver_id = auth.uid();
  end if;

  return changed;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.update_my_vehicle_location(p_vehicle_id uuid, p_latitude double precision, p_longitude double precision)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  current_driver uuid := auth.uid();
  had_fresh_location boolean := false;
  location_saved boolean := false;
begin
  if current_driver is null then
    raise exception 'Authentication required';
  end if;

  if p_latitude is null or p_latitude not between 27 and 44.5
     or p_longitude is null or p_longitude not between -19 and 5.5 then
    raise exception 'GPS coordinates are outside Spanish territory bounds';
  end if;

  select exists (
    select 1
      from public.vehicle_locations l
     where l.vehicle_id = p_vehicle_id
       and l.driver_id = current_driver
       and l.updated_at >= now() - interval '120 seconds'
  ) into had_fresh_location;

  insert into public.vehicle_locations (vehicle_id, driver_id, latitude, longitude, updated_at)
  select v.id, current_driver, p_latitude, p_longitude, now()
    from public.vehicles v
    join public.profiles p on p.id = v.driver_id
   where v.id = p_vehicle_id
     and v.driver_id = current_driver
     and p.role = 'driver'
     and v.verification_status = 'approved'
     and v.is_online = true
     and private.vehicle_has_current_authorization(v.id)
  on conflict (vehicle_id) do update
    set driver_id = excluded.driver_id,
        latitude = excluded.latitude,
        longitude = excluded.longitude,
        updated_at = now();

  location_saved := found;
  if location_saved and not had_fresh_location then
    perform public.dispatch_waiting_trips();
  end if;
  return location_saved;
end;
$function$
;
