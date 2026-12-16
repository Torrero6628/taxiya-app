-- Store scheduled pickup as an absolute timestamp; null means ASAP.
alter table public.trips
  add column if not exists scheduled_pickup_at timestamptz;

create index if not exists trips_scheduled_dispatch_idx
  on public.trips (scheduled_pickup_at, requested_at)
  where status = 'requested';

comment on column public.trips.scheduled_pickup_at is
  'Passenger-selected pickup instant. Null means ASAP. Dispatch offers start no earlier than 10 minutes before this time.';

-- TAXIYA: only offer trips to vehicles with a current approved permit
-- and its approved supporting document. The polling response already applies
-- this rule; enforce it at offer creation as well.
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

  -- Keep scheduled requests out of dispatch until ten minutes before pickup.
  if selected_trip.scheduled_pickup_at is not null
     and selected_trip.scheduled_pickup_at > now() + interval '10 minutes' then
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

revoke all on function public.dispatch_next_trip_offer(uuid) from public, anon, authenticated;


drop function if exists public.get_my_trip_offers();

create function public.get_my_trip_offers()
returns table(
 offer_id uuid, trip_id uuid, vehicle_id uuid, expires_at timestamptz,
 service_type text, pickup_address text, destination_address text,
 pickup_province text, requested_at timestamptz,
 passenger_count integer, suitcase_count integer, hand_luggage_count integer,
 extra_luggage_count integer, has_pet boolean, child_seat_type text,
 special_requirements text,
 scheduled_pickup_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $function$
declare current_driver uuid := auth.uid(); waiting_trip record;
begin
 if current_driver is null then raise exception 'Authentication required'; end if;
 if not exists(select 1 from public.profiles p where p.id=current_driver and p.role='driver') then
   raise exception 'Driver profile required';
 end if;
 for waiting_trip in
   select t.id from public.trips t
   where t.status='requested' and t.assigned_driver_id is null and t.assigned_vehicle_id is null
   and exists(select 1 from public.vehicles v where v.driver_id=current_driver
     and v.verification_status='approved' and v.is_online=true and v.is_available=true
     and v.service_type=t.service_type
     and lower(btrim(v.service_province))=lower(btrim(t.pickup_province))
     and private.vehicle_has_current_authorization(v.id)
     and private.vehicle_matches_trip(v,t))
   order by t.requested_at asc limit 50
 loop
   perform public.dispatch_next_trip_offer(waiting_trip.id);
 end loop;
 return query
 select o.id,t.id,o.vehicle_id,o.expires_at,t.service_type,t.pickup_address,t.destination_address,
        t.pickup_province,t.requested_at,t.passenger_count,t.suitcase_count,t.hand_luggage_count,
        t.extra_luggage_count,t.has_pet,t.child_seat_type,t.special_requirements,t.scheduled_pickup_at
 from public.trip_driver_offers o
 join public.trips t on t.id=o.trip_id
 join public.vehicles v on v.id=o.vehicle_id
 join public.vehicle_locations l on l.vehicle_id=v.id and l.driver_id=current_driver
 where o.driver_id=current_driver and o.status='pending' and o.expires_at>now()
 and t.status='requested' and t.assigned_driver_id is null and t.assigned_vehicle_id is null
 and (t.scheduled_pickup_at is null or t.scheduled_pickup_at <= now() + interval '10 minutes')
 and v.driver_id=current_driver and v.verification_status='approved'
 and v.is_online=true and v.is_available=true and v.service_type=t.service_type
 and private.vehicle_matches_trip(v,t) and private.vehicle_has_current_authorization(v.id)
 and lower(btrim(v.service_province))=lower(btrim(t.pickup_province))
 and l.updated_at>=now()-interval '120 seconds'
 order by o.offered_at asc;
end;
$function$;

-- Restore the agreed 10% platform commission for new and unsettled settlements.
-- TAXIYA-APP: set the platform commission to 10% for all new and unsettled trips.
alter table public.trip_payments
  alter column commission_bps set default 1000,
  alter column commission_percent set default 10;

alter table public.trips
  alter column platform_commission_percent set default 10;

-- Keep already-paid historical ledger rows unchanged and valid.
alter table public.trip_payments
  drop constraint if exists trip_payments_fee_split_check;

-- Reprice every unsettled record before enforcing the new constraint.
-- This also repairs rows where bps was already 1000 but the percent field drifted.
update public.trip_payments
   set commission_bps = 1000,
       commission_percent = 10,
       platform_fee_cents = round(amount_cents::numeric * 1000 / 10000)::integer,
       driver_payout_cents = amount_cents - round(amount_cents::numeric * 1000 / 10000)::integer,
       updated_at = now()
 where payment_status in ('pending', 'failed')
   and (
     commission_bps <> 1000
     or commission_percent <> 10
     or platform_fee_cents <> round(amount_cents::numeric * 1000 / 10000)::integer
     or driver_payout_cents <> amount_cents - round(amount_cents::numeric * 1000 / 10000)::integer
   );

-- Keep settled historical splits auditable; all unsettled/new records must be 10%.
alter table public.trip_payments
  add constraint trip_payments_fee_split_check
  check (
    platform_fee_cents + driver_payout_cents = amount_cents
    and platform_fee_cents = round(amount_cents::numeric * commission_bps::numeric / 10000)::integer
    and (
      (
        payment_status in ('pending', 'failed')
        and commission_bps = 1000
        and commission_percent = 10
      )
      or (
        payment_status not in ('pending', 'failed')
        and commission_percent = commission_bps::numeric / 100
      )
    )
  );

update public.trips t
   set platform_fee_cents = p.platform_fee_cents,
       driver_payout_cents = p.driver_payout_cents,
       platform_commission_percent = 10,
       updated_at = now()
  from public.trip_payments p
 where p.trip_id = t.id
   and p.payment_status in ('pending', 'failed')
   and p.commission_bps = 1000
   and t.final_fare_cents = p.amount_cents;

create or replace function public.complete_driver_trip(p_trip_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  trip_row record;
  fare_cents integer;
  fee_cents integer;
  payout_cents integer;
  payment_row record;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;
  perform pg_advisory_xact_lock(7242026, 41004);
  select t.id, t.passenger_id, t.assigned_driver_id, t.assigned_vehicle_id,
         t.status, t.service_type, t.quoted_fare_cents, t.meter_final_fare_cents,
         t.meter_verified_at, t.meter_source, t.fare_source, t.final_fare_cents
    into trip_row
    from public.trips t
   where t.id = p_trip_id and t.assigned_driver_id = auth.uid()
   for update;
  if not found then raise exception 'Trip not found or not assigned to this driver'; end if;
  if trip_row.status <> 'in_progress' or trip_row.final_fare_cents is not null then
    raise exception 'Only an unfinished in-progress trip can be completed';
  end if;
  if trip_row.service_type = 'taxi' then
    if trip_row.fare_source <> 'verified_taximeter'
       or trip_row.meter_final_fare_cents is null
       or trip_row.meter_final_fare_cents < 1
       or trip_row.meter_verified_at is null
       or nullif(btrim(trip_row.meter_source), '') is null then
      raise exception 'Taxi completion requires verified official taximeter data. Manual fare entry is not accepted.';
    end if;
    fare_cents := trip_row.meter_final_fare_cents;
  elsif trip_row.service_type = 'vtc' then
    if trip_row.fare_source <> 'server_vtc_quote'
       or trip_row.quoted_fare_cents is null
       or trip_row.quoted_fare_cents < 1 then
      raise exception 'VTC completion requires a locked server-generated fare quote.';
    end if;
    fare_cents := trip_row.quoted_fare_cents;
  else
    raise exception 'Unsupported trip service type';
  end if;
  if fare_cents > 10000000 then raise exception 'Fare exceeds the permitted maximum'; end if;
  fee_cents := round(fare_cents::numeric * 1000 / 10000)::integer;
  payout_cents := fare_cents - fee_cents;
  update public.trips
     set status = 'completed', final_fare_cents = fare_cents,
         platform_fee_cents = fee_cents, driver_payout_cents = payout_cents,
         platform_commission_percent = 10,
         completed_at = now(), updated_at = now()
   where id = p_trip_id and assigned_driver_id = auth.uid()
     and status = 'in_progress' and final_fare_cents is null;
  if not found then raise exception 'Trip completion conflict; refresh and try again'; end if;
  insert into public.trip_payments (
    trip_id, passenger_id, driver_id, currency, amount_cents,
    platform_fee_cents, driver_payout_cents, commission_bps,
    commission_percent, payment_status, payment_provider
  ) values (
    trip_row.id, trip_row.passenger_id, trip_row.assigned_driver_id, 'EUR',
    fare_cents, fee_cents, payout_cents, 1000, 10, 'pending', 'stripe'
  ) on conflict (trip_id) do nothing;
  select p.passenger_id, p.driver_id, p.amount_cents,
         p.platform_fee_cents, p.driver_payout_cents, p.commission_bps,
         p.commission_percent
    into payment_row from public.trip_payments p
   where p.trip_id = trip_row.id for update;
  if not found
     or payment_row.passenger_id <> trip_row.passenger_id
     or payment_row.driver_id is distinct from trip_row.assigned_driver_id
     or payment_row.amount_cents <> fare_cents
     or payment_row.platform_fee_cents <> fee_cents
     or payment_row.driver_payout_cents <> payout_cents
     or payment_row.commission_bps <> 1000
     or payment_row.commission_percent <> 10 then
    raise exception 'Payment ledger conflict; trip completion rolled back';
  end if;
  if trip_row.assigned_vehicle_id is not null then
    update public.vehicles set is_available = is_online, updated_at = now()
     where id = trip_row.assigned_vehicle_id and driver_id = auth.uid()
       and verification_status = 'approved';
  end if;
  perform public.dispatch_waiting_trips();
  return 'completed';
end;
$$;

comment on function public.complete_driver_trip(uuid) is
  'Completes a trip only from a server-locked VTC quote or verified official taximeter data; calculates the fixed 10% platform commission and creates the Stripe payment ledger atomically.';
