-- 1) A taxi booked for a later day  2) a chat between the passenger and the driver of a ride
-- 2b) the passenger's own note of the fare, with a photo of the taximeter
-- 3) arrival rule for typed addresses  4) forgotten requests close themselves.
-- Both new tables are reachable only through the TAXIYA server (service_role): no browser access at all.

create table public.trip_reservations (
  id uuid primary key default gen_random_uuid(),
  passenger_id uuid not null references public.profiles(id) on delete cascade,
  driver_id uuid references public.profiles(id) on delete set null,
  vehicle_id uuid references public.vehicles(id) on delete set null,
  trip_id uuid unique references public.trips(id) on delete set null,
  status text not null default 'open' check (status in ('open','taken','converted','cancelled','expired')),
  pickup_at timestamptz not null,
  time_zone text not null default 'Europe/Madrid' check (time_zone in ('Europe/Madrid','Atlantic/Canary')),
  pickup_address text not null check (char_length(pickup_address) between 1 and 300),
  destination_address text not null check (char_length(destination_address) between 1 and 300),
  pickup_province text not null,
  pickup_latitude double precision not null check (pickup_latitude between -90 and 90),
  pickup_longitude double precision not null check (pickup_longitude between -180 and 180),
  pickup_precise boolean not null default false,
  payment_method text not null check (payment_method in ('in_car_card','in_car_cash')),
  released_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (status <> 'taken' or (driver_id is not null and vehicle_id is not null))
);
create index trip_reservations_open_idx on public.trip_reservations (pickup_province, pickup_at) where status = 'open';
create index trip_reservations_driver_idx on public.trip_reservations (driver_id, pickup_at);
create index trip_reservations_passenger_idx on public.trip_reservations (passenger_id, pickup_at);
create index trip_reservations_vehicle_idx on public.trip_reservations (vehicle_id);

create table public.ride_messages (
  id bigint generated always as identity primary key,
  trip_id uuid references public.trips(id) on delete cascade,
  reservation_id uuid references public.trip_reservations(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('text','quick','place')),
  body text check (body is null or char_length(body) between 1 and 500),
  latitude double precision check (latitude between -90 and 90),
  longitude double precision check (longitude between -180 and 180),
  created_at timestamptz not null default now(),
  check (num_nonnulls(trip_id, reservation_id) = 1),
  check ((kind = 'place' and latitude is not null and longitude is not null) or (kind <> 'place' and body is not null))
);
create index ride_messages_trip_idx on public.ride_messages (trip_id, id);
create index ride_messages_reservation_idx on public.ride_messages (reservation_id, id);
create index ride_messages_sender_idx on public.ride_messages (sender_id);
create index ride_messages_created_idx on public.ride_messages (created_at);

-- What the passenger says was paid, next to what the driver entered. Only the server and the administrators see it.
create table public.trip_fare_checks (
  trip_id uuid primary key references public.trips(id) on delete cascade,
  passenger_id uuid not null references public.profiles(id) on delete cascade,
  amount_cents integer not null check (amount_cents between 100 and 100000),
  photo_path text,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);
create index trip_fare_checks_passenger_idx on public.trip_fare_checks (passenger_id);
create index trip_fare_checks_created_idx on public.trip_fare_checks (created_at desc);
alter table public.trip_fare_checks enable row level security;
revoke all on public.trip_fare_checks from public, anon, authenticated;
grant select, insert, update, delete on public.trip_fare_checks to service_role;
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fare-photos', 'fare-photos', false, 4194304, array['image/jpeg','image/png','image/webp']) on conflict (id) do nothing;

alter table public.trip_reservations enable row level security;
alter table public.ride_messages enable row level security;
revoke all on public.trip_reservations, public.ride_messages from public, anon, authenticated;
grant select, insert, update, delete on public.trip_reservations, public.ride_messages to service_role;

alter table public.trips add column pickup_precise boolean not null default true;
comment on column public.trips.pickup_precise is 'False when the pickup point comes from a typed address, not from the passenger''s GPS.';

-- The approved vehicle a driver may use for reservations of a province; null when the driver may not take any.
create or replace function private.reservation_vehicle(p_driver_id uuid, p_province text default null)
returns uuid language sql stable security definer set search_path to '' as $$
  select v.id from public.vehicles v
    join public.profiles p on p.id = v.driver_id and p.role = 'driver'
   where v.driver_id = p_driver_id and v.verification_status = 'approved' and v.service_type = 'taxi'
     and private.vehicle_has_current_authorization(v.id)
     and (p_province is null or lower(btrim(v.service_province)) = lower(btrim(p_province)))
     and not exists (select 1 from public.driver_suspensions s where s.driver_id = p_driver_id and s.lifted_at is null
                       and s.starts_at <= now() and (s.ends_at is null or s.ends_at > now()))
   order by v.is_online desc, v.created_at limit 1
$$;

create or replace function public.create_reservation(
  p_passenger_id uuid, p_id uuid, p_local_time text, p_pickup_address text, p_destination_address text, p_province text,
  p_latitude double precision, p_longitude double precision, p_precise boolean, p_payment_method text)
returns uuid language plpgsql security definer set search_path to '' as $$
declare zone text := case when p_province in ('Las Palmas','Santa Cruz de Tenerife') then 'Atlantic/Canary' else 'Europe/Madrid' end;
  at_time timestamptz; same uuid;
begin
  if not exists (select 1 from public.profiles where id = p_passenger_id and role = 'passenger') then raise exception 'PASSENGER_ONLY'; end if;
  -- "2026-12-28T09:30" is the time on the clock at the pickup, wherever the phone is.
  if p_local_time !~ '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$' then raise exception 'BAD_TIME'; end if;
  at_time := p_local_time::timestamp at time zone zone;
  perform pg_advisory_xact_lock(hashtextextended('taxiya:reservation:' || p_passenger_id::text, 0));
  select id into same from public.trip_reservations where id = p_id and passenger_id = p_passenger_id;
  if found then return same; end if;
  if at_time < now() + interval '45 minutes' then raise exception 'TOO_SOON'; end if;
  if at_time > now() + interval '60 days' then raise exception 'TOO_FAR'; end if;
  if (select count(*) from public.trip_reservations where passenger_id = p_passenger_id and status in ('open','taken')) >= 5 then raise exception 'TOO_MANY'; end if;
  insert into public.trip_reservations (id, passenger_id, pickup_at, time_zone, pickup_address, destination_address, pickup_province, pickup_latitude, pickup_longitude, pickup_precise, payment_method)
  values (p_id, p_passenger_id, at_time, zone, btrim(p_pickup_address), btrim(p_destination_address), p_province, p_latitude, p_longitude, coalesce(p_precise, false), p_payment_method);
  return p_id;
end $$;

create or replace function public.take_reservation(p_driver_id uuid, p_id uuid)
returns void language plpgsql security definer set search_path to '' as $$
declare r public.trip_reservations%rowtype; car uuid;
begin
  -- One driver at a time, so two taps cannot take two rides for the same hour.
  perform 1 from public.profiles where id = p_driver_id for update;
  select * into r from public.trip_reservations where id = p_id for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if r.status = 'taken' and r.driver_id = p_driver_id then return; end if;
  if r.status <> 'open' or r.pickup_at < now() then raise exception 'ALREADY_TAKEN'; end if;
  car := private.reservation_vehicle(p_driver_id, r.pickup_province);
  if car is null then raise exception 'NOT_ALLOWED'; end if;
  if coalesce((select sum(l.amount_cents) from public.driver_commission_ledger l where l.driver_id = p_driver_id), 0) <= 0 then raise exception 'BALANCE_REQUIRED'; end if;
  if exists (select 1 from public.trip_reservations o where o.driver_id = p_driver_id and o.status = 'taken'
               and o.pickup_at > r.pickup_at - interval '60 minutes' and o.pickup_at < r.pickup_at + interval '60 minutes') then raise exception 'SAME_HOUR'; end if;
  update public.trip_reservations set status = 'taken', driver_id = p_driver_id, vehicle_id = car, released_at = null, updated_at = now() where id = p_id;
end $$;

create or replace function public.release_reservation(p_driver_id uuid, p_id uuid)
returns void language plpgsql security definer set search_path to '' as $$
begin
  update public.trip_reservations set status = 'open', driver_id = null, vehicle_id = null, released_at = now(), updated_at = now()
   where id = p_id and driver_id = p_driver_id and status = 'taken';
  if not found then raise exception 'NOT_FOUND'; end if;
  -- The next driver must not read what was written to the previous one.
  delete from public.ride_messages where reservation_id = p_id;
end $$;

create or replace function public.cancel_reservation(p_passenger_id uuid, p_id uuid)
returns void language plpgsql security definer set search_path to '' as $$
begin
  update public.trip_reservations set status = 'cancelled', updated_at = now()
   where id = p_id and passenger_id = p_passenger_id and status in ('open','taken');
  if not found then raise exception 'NOT_FOUND'; end if;
end $$;

-- Turns a reservation into a normal ride: straight to its driver, or to all free taxis nearby when p_driver_id is null.
create or replace function private.reservation_to_trip(r public.trip_reservations, p_driver_id uuid)
returns uuid language plpgsql security definer set search_path to '' as $$
declare new_trip uuid;
begin
  -- A booked ride must not fail because an older one is still waiting for its stars.
  perform set_config('taxiya.from_reservation', '1', true);
  insert into public.trips (passenger_id, service_type, fare_calculation_mode, vehicle_category, pickup_address, destination_address, pickup_province,
      pickup_latitude, pickup_longitude, pickup_precise, payment_method, scheduled_pickup_at, status, assigned_driver_id, assigned_vehicle_id, accepted_at)
  values (r.passenger_id, 'taxi', 'taximeter', 'standard', r.pickup_address, r.destination_address, r.pickup_province,
      r.pickup_latitude, r.pickup_longitude, r.pickup_precise, r.payment_method, case when p_driver_id is null then null else r.pickup_at end,
      case when p_driver_id is null then 'requested' else 'driver_arriving' end, p_driver_id, case when p_driver_id is null then null else r.vehicle_id end,
      case when p_driver_id is null then null else now() end)
  returning id into new_trip;
  perform set_config('taxiya.from_reservation', '', true);
  if p_driver_id is not null then update public.vehicles set is_available = false, updated_at = now() where id = r.vehicle_id; end if;
  if p_driver_id is null then delete from public.ride_messages where reservation_id = r.id; end if; -- another driver will come
  update public.trip_reservations set status = 'converted', trip_id = new_trip, updated_at = now() where id = r.id;
  return new_trip;
end $$;

create or replace function public.start_reservation(p_driver_id uuid, p_id uuid)
returns uuid language plpgsql security definer set search_path to '' as $$
declare r public.trip_reservations%rowtype;
begin
  perform 1 from public.profiles where id = p_driver_id for update;
  select * into r from public.trip_reservations where id = p_id and driver_id = p_driver_id for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if r.status = 'converted' then return r.trip_id; end if;
  if r.status <> 'taken' then raise exception 'NOT_FOUND'; end if;
  if r.pickup_at > now() + interval '2 hours' then raise exception 'TOO_EARLY'; end if;
  if private.reservation_vehicle(p_driver_id, r.pickup_province) is null then raise exception 'NOT_ALLOWED'; end if;
  if exists (select 1 from public.trips t where t.assigned_driver_id = p_driver_id and t.status in ('accepted','driver_arriving','in_progress')) then raise exception 'BUSY'; end if;
  if exists (select 1 from public.trips t where t.passenger_id = r.passenger_id and t.status = 'in_progress') then raise exception 'PASSENGER_BUSY'; end if;
  return private.reservation_to_trip(r, p_driver_id);
end $$;

-- The passenger does not want to wait for a driver who has not set off: look for any free taxi now.
create or replace function public.rescue_reservation(p_passenger_id uuid, p_id uuid)
returns uuid language plpgsql security definer set search_path to '' as $$
declare r public.trip_reservations%rowtype;
begin
  select * into r from public.trip_reservations where id = p_id and passenger_id = p_passenger_id for update;
  if not found or r.status not in ('open','taken') then raise exception 'NOT_FOUND'; end if;
  if r.pickup_at > now() + interval '15 minutes' then raise exception 'TOO_EARLY'; end if;
  if exists (select 1 from public.trips t where t.passenger_id = p_passenger_id and t.status in ('requested','accepted','driver_arriving','in_progress')) then raise exception 'PASSENGER_BUSY'; end if;
  return private.reservation_to_trip(r, null);
end $$;

-- Every five minutes: bookings nobody took go to the free taxis 20 minutes before, old ones close, forgotten requests and old chats go away.
create or replace function public.taxiya_ride_housekeeping()
returns void language plpgsql security definer set search_path to '' as $$
declare r public.trip_reservations%rowtype;
begin
  for r in select * from public.trip_reservations where status = 'open' and pickup_at between now() - interval '10 minutes' and now() + interval '20 minutes' order by pickup_at limit 100 for update skip locked loop
    begin
      if not exists (select 1 from public.trips t where t.passenger_id = r.passenger_id and t.status in ('requested','accepted','driver_arriving','in_progress')) then
        perform private.reservation_to_trip(r, null);
      end if;
    exception when others then null; -- one broken booking must not stop the others
    end;
  end loop;
  update public.trip_reservations set status = 'expired', updated_at = now()
   where (status = 'open' and pickup_at < now() - interval '10 minutes') or (status = 'taken' and pickup_at < now() - interval '2 hours');
  update public.trips set status = 'cancelled', cancelled_at = now(), updated_at = now()
   where status = 'requested' and assigned_driver_id is null and requested_at < now() - interval '30 minutes';
  delete from public.ride_messages where created_at < now() - interval '30 days';
end $$;

-- Who may use the chat of a ride or a booking, and whether it is open now.
create or replace function public.ride_chat_access(p_user_id uuid, p_trip_id uuid, p_reservation_id uuid)
returns table (trip_id uuid, reservation_id uuid, is_open boolean) language sql stable security definer set search_path to '' as $$
  select t.id, r.id, t.status in ('accepted','driver_arriving','in_progress')
    from public.trips t left join public.trip_reservations r on r.trip_id = t.id
   where p_trip_id is not null and t.id = p_trip_id and t.assigned_driver_id is not null and p_user_id in (t.passenger_id, t.assigned_driver_id)
  union all
  select null::uuid, r.id, r.status = 'taken'
    from public.trip_reservations r
   where p_trip_id is null and r.id = p_reservation_id and r.driver_id is not null and p_user_id in (r.passenger_id, r.driver_id)
$$;

do $$ declare f text; begin
  foreach f in array array['create_reservation(uuid,uuid,text,text,text,text,double precision,double precision,boolean,text)','take_reservation(uuid,uuid)','release_reservation(uuid,uuid)','cancel_reservation(uuid,uuid)','start_reservation(uuid,uuid)','rescue_reservation(uuid,uuid)','taxiya_ride_housekeeping()','ride_chat_access(uuid,uuid,uuid)'] loop
    execute 'revoke all on function public.' || f || ' from public, anon, authenticated';
    execute 'grant execute on function public.' || f || ' to service_role';
  end loop;
end $$;
revoke all on function private.reservation_vehicle(uuid,text) from public, anon, authenticated;
revoke all on function private.reservation_to_trip(public.trip_reservations,uuid) from public, anon, authenticated;

select cron.schedule('taxiya-ride-housekeeping', '*/5 * * * *', 'select public.taxiya_ride_housekeeping();');

CREATE OR REPLACE FUNCTION public.require_passenger_card_for_new_trip()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  card_id text;
begin
  -- Rides made from a booking were checked when they were booked. The setting only lives inside that one database call.
  if current_setting('taxiya.from_reservation', true) = '1' then return new; end if;
  if coalesce(auth.role(), '') = 'service_role' then
    return new;
  end if;
  if coalesce(auth.role(), '') <> 'authenticated' or auth.uid() is distinct from new.passenger_id then
    raise exception 'Authenticated passenger access required';
  end if;
  select stripe_default_payment_method_id into card_id
    from public.profiles
   where id = new.passenger_id and role = 'passenger';
  if card_id is null then
    raise exception 'A payment card must be registered before requesting a ride';
  end if;
  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.taxiya_block_trip_until_rated()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  perform pg_advisory_xact_lock(7242026,41004);
  perform pg_advisory_xact_lock(hashtextextended('taxiya:passenger-rating:' || new.passenger_id::text, 0));
  if exists (select 1 from public.trips t where t.passenger_id = new.passenger_id and t.status = 'in_progress') then
    raise exception 'ACTIVE_TRIP: finish your current trip before requesting a new one' using errcode = 'P0001';
  end if;
  if current_setting('taxiya.from_reservation', true) = '1' then return new; end if;
  if public.has_unrated_trip(new.passenger_id) then
    raise exception 'RATING_REQUIRED: rate your previous trip (1-5 stars) before requesting a new one' using errcode = 'P0001';
  end if;
  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.mark_driver_arrived(p_trip_id uuid, p_accuracy_m numeric)
 RETURNS timestamp with time zone
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare t public.trips%rowtype; distance_m double precision;
begin
  if auth.uid() is not null and not exists (
    select 1 from public.profiles p where p.id=auth.uid() and p.role='driver'
  ) then
    raise exception 'Driver profile required' using errcode='42501';
  end if;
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
 -- A typed address (an airport, a long street) may lie far from its map point: 2 km instead of 150 m.
 if t.pickup_precise and distance_m > 150 then raise exception 'Driver is not within 150 metres of the pickup point'; end if;
 if distance_m > 2000 then raise exception 'Driver is not within 150 metres of the pickup point'; end if;
 update public.trips set driver_arrived_at=now(),driver_arrival_accuracy_m=p_accuracy_m,updated_at=now()
 where id=p_trip_id;
 return now();
end;$function$;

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

  if not found then return false; end if;

  if selected_trip.scheduled_pickup_at is not null
     and selected_trip.scheduled_pickup_at > now() + interval '15 minutes' then
    return false;
  end if;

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
     and private.vehicle_has_current_authorization(v.id)
     and v.is_online = true
     and v.is_available = true
     and v.service_type = selected_trip.service_type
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
     -- A driver with a booked ride in the next 45 minutes keeps that time free.
     and not exists (
       select 1 from public.trip_reservations booked
        where booked.driver_id = v.driver_id and booked.status = 'taken'
          and booked.pickup_at between now() - interval '30 minutes' and now() + interval '45 minutes'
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
    (p_trip_id, candidate.driver_id, candidate.vehicle_id,
     'pending', now(), now() + interval '2 minutes');
  return true;
end;
$function$;
