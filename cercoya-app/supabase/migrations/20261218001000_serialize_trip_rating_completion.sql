-- TAXIYA-APP: serialize booking and driver completion so a booking cannot
-- bypass the mandatory rating gate while a trip is finishing.
-- Depends on PR #23 and #28. Normal application transactions are READ COMMITTED.
-- Preserve the existing dispatch lock order (global key first, passenger key second).
-- Reject booking during in_progress; no restrictions added for other statuses.

create or replace function public.taxiya_block_trip_until_rated()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(7242026,41004);
  perform pg_advisory_xact_lock(hashtextextended('taxiya:passenger-rating:' || new.passenger_id::text, 0));
  if exists (select 1 from public.trips t where t.passenger_id = new.passenger_id and t.status = 'in_progress') then
    raise exception 'ACTIVE_TRIP: finish your current trip before requesting a new one' using errcode = 'P0001';
  end if;
  if public.has_unrated_trip(new.passenger_id) then
    raise exception 'RATING_REQUIRED: rate your previous trip (1-5 stars) before requesting a new one' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

revoke all on function public.taxiya_block_trip_until_rated() from public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.complete_driver_trip(p_trip_id uuid)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare trip_row record; fare_cents integer; fee_cents integer; payout_cents integer; payment_row record;
begin
  if auth.uid() is not null and not exists (
    select 1 from public.profiles p where p.id=auth.uid() and p.role='driver'
  ) then
    raise exception 'Driver profile required' using errcode='42501';
  end if;
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  perform pg_advisory_xact_lock(7242026,41004);
  select t.id,t.passenger_id,t.assigned_driver_id,t.assigned_vehicle_id,t.status,t.service_type,
         t.quoted_fare_cents,t.meter_final_fare_cents,t.meter_verified_at,t.meter_source,
         t.fare_source,t.final_fare_cents,t.meter_tariff_id
    into trip_row from public.trips t
   where t.id=p_trip_id and t.assigned_driver_id=auth.uid() for update;
  if not found then raise exception 'Trip not found or not assigned to this driver'; end if;
  -- Match the booking trigger: global dispatch lock, then passenger lock.
  perform pg_advisory_xact_lock(hashtextextended('taxiya:passenger-rating:' || trip_row.passenger_id::text, 0));
  if trip_row.status<>'in_progress' or trip_row.final_fare_cents is not null then
    raise exception 'Only an unfinished in-progress trip can be completed';
  end if;
  if trip_row.service_type='taxi' then
    if trip_row.fare_source<>'verified_taximeter' or trip_row.meter_final_fare_cents is null
       or trip_row.meter_final_fare_cents<1 or trip_row.meter_verified_at is null
       or nullif(btrim(trip_row.meter_source),'') is null or trip_row.meter_tariff_id is null
       or not exists (
         select 1 from public.taximeter_readings r
         join public.taxi_meter_tariffs x on x.id=r.tariff_id
         where r.trip_id=trip_row.id and r.vehicle_id=trip_row.assigned_vehicle_id
           and r.tariff_id=trip_row.meter_tariff_id and r.fare_cents=trip_row.meter_final_fare_cents
           and x.effective_from <= (r.meter_ended_at at time zone 'Europe/Madrid')::date
           and (x.effective_to is null or x.effective_to >= (r.meter_ended_at at time zone 'Europe/Madrid')::date)
       ) then
      raise exception 'Taxi completion requires a verified reading from the official tariff valid at meter stop. Manual fare entry is not accepted.';
    end if;
    fare_cents:=trip_row.meter_final_fare_cents;
  elsif trip_row.service_type='vtc' then
    if trip_row.fare_source<>'server_vtc_quote' or trip_row.quoted_fare_cents is null or trip_row.quoted_fare_cents<1 then
      raise exception 'VTC completion requires a locked server-generated fare quote.';
    end if;
    fare_cents:=trip_row.quoted_fare_cents;
  else raise exception 'Unsupported trip service type';
  end if;
  if fare_cents>10000000 then raise exception 'Fare exceeds the permitted maximum'; end if;
  fee_cents:=round(fare_cents::numeric*500/10000)::integer;
  payout_cents:=fare_cents-fee_cents;
  update public.trips set status='completed',final_fare_cents=fare_cents,platform_fee_cents=fee_cents,
    driver_payout_cents=payout_cents,platform_commission_percent=5,completed_at=now(),updated_at=now()
   where id=p_trip_id and assigned_driver_id=auth.uid() and status='in_progress' and final_fare_cents is null;
  if not found then raise exception 'Trip completion conflict; refresh and try again'; end if;
  insert into public.trip_completion_acts(trip_id,passenger_id,driver_id,snapshot,content_sha256,driver_confirmed_at)
  select t.id,t.passenger_id,t.assigned_driver_id,jsonb_build_object('act_version',1,'trip_id',t.id,'service_type',t.service_type,'currency',t.currency,'pickup_address',t.pickup_address,'destination_address',t.destination_address,'requested_at',t.requested_at,'accepted_at',t.accepted_at,'driver_arrived_at',t.driver_arrived_at,'passenger_boarding_confirmed_at',t.passenger_boarding_confirmed_at,'waiting_duration_seconds',t.waiting_duration_seconds,'trip_started_at',t.trip_started_at,'completed_at',t.completed_at,'final_fare_cents',t.final_fare_cents,'fare_source',t.fare_source,'meter_verified_at',t.meter_verified_at,'meter_tariff_id',t.meter_tariff_id,'platform_commission_percent',t.platform_commission_percent,'platform_fee_cents',t.platform_fee_cents,'driver_payout_cents',t.driver_payout_cents),
    encode(extensions.digest(convert_to((jsonb_build_object('act_version',1,'trip_id',t.id,'service_type',t.service_type,'currency',t.currency,'pickup_address',t.pickup_address,'destination_address',t.destination_address,'requested_at',t.requested_at,'accepted_at',t.accepted_at,'driver_arrived_at',t.driver_arrived_at,'passenger_boarding_confirmed_at',t.passenger_boarding_confirmed_at,'waiting_duration_seconds',t.waiting_duration_seconds,'trip_started_at',t.trip_started_at,'completed_at',t.completed_at,'final_fare_cents',t.final_fare_cents,'fare_source',t.fare_source,'meter_verified_at',t.meter_verified_at,'meter_tariff_id',t.meter_tariff_id,'platform_commission_percent',t.platform_commission_percent,'platform_fee_cents',t.platform_fee_cents,'driver_payout_cents',t.driver_payout_cents))::text,'UTF8'),'sha256'),'hex'),t.completed_at
  from public.trips t where t.id=p_trip_id
  on conflict (trip_id) do nothing;
  insert into public.trip_payments(trip_id,passenger_id,driver_id,currency,amount_cents,platform_fee_cents,
    driver_payout_cents,commission_bps,commission_percent,payment_status,payment_provider)
  values(trip_row.id,trip_row.passenger_id,trip_row.assigned_driver_id,'EUR',fare_cents,fee_cents,payout_cents,500,5,'pending','stripe')
  on conflict(trip_id) do nothing;
  select p.passenger_id,p.driver_id,p.amount_cents,p.platform_fee_cents,p.driver_payout_cents,p.commission_bps,p.commission_percent
    into payment_row from public.trip_payments p where p.trip_id=trip_row.id for update;
  if not found or payment_row.passenger_id<>trip_row.passenger_id
     or payment_row.driver_id is distinct from trip_row.assigned_driver_id
     or payment_row.amount_cents<>fare_cents or payment_row.platform_fee_cents<>fee_cents
     or payment_row.driver_payout_cents<>payout_cents or payment_row.commission_bps<>500
     or payment_row.commission_percent<>5 then raise exception 'Payment ledger conflict; trip completion rolled back'; end if;
  if trip_row.assigned_vehicle_id is not null then
    update public.vehicles set is_available=is_online,updated_at=now()
     where id=trip_row.assigned_vehicle_id and driver_id=auth.uid() and verification_status='approved';
  end if;
  perform public.dispatch_waiting_trips();
  return 'completed';
end; $function$;

revoke all on function public.complete_driver_trip(uuid) from public, anon, authenticated, service_role;
grant execute on function public.complete_driver_trip(uuid) to authenticated, service_role;
