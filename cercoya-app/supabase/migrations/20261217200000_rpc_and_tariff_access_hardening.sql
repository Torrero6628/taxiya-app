-- TAXIYA: explicit RPC caller checks and server-only tariff tables.
-- Based on the read-only live catalog and the acceptance guard from PR #27.
-- Requires the database-history reconciliation (PR #24), #23, #26 and #27.
-- No data updates, payout changes or payment changes.

CREATE OR REPLACE FUNCTION public.accept_trip_request(p_trip_id uuid, p_vehicle_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare current_driver uuid:=auth.uid(); selected_vehicle public.vehicles%rowtype; selected_trip public.trips%rowtype;
 selected_offer public.trip_driver_offers%rowtype; vehicle_latitude double precision; vehicle_longitude double precision; distance_meters double precision;
begin
 if current_driver is null then raise exception 'Authentication required'; end if;
 if not exists (select 1 from public.profiles p where p.id=current_driver and p.role='driver') then
   raise exception 'Driver profile required' using errcode='42501';
 end if;
 -- An unrelated caller must not lock or dispatch another passenger's trip.
 if not exists (select 1 from public.trip_driver_offers o
   where o.trip_id=p_trip_id and o.driver_id=current_driver and o.vehicle_id=p_vehicle_id) then
   return false;
 end if;
 select t.* into selected_trip from public.trips t where t.id=p_trip_id and t.status='requested'
 and t.assigned_driver_id is null and t.assigned_vehicle_id is null for update;
 if not found then raise exception 'Trip request is no longer available'; end if;
 select o.* into selected_offer from public.trip_driver_offers o where o.trip_id=p_trip_id and o.driver_id=current_driver
 and o.vehicle_id=p_vehicle_id and o.status='pending' and o.expires_at>now() for update;
 if not found then perform public.dispatch_next_trip_offer(p_trip_id); return false; end if;
 perform 1 from public.profiles p where p.id=current_driver and p.role='driver' for update;
 if not found then raise exception 'Driver profile required'; end if;
 -- The profile row above is also locked before suspension inserts/updates.
 -- Use actual wall time: an acceptance transaction can have started before
 -- a suspension committed while it waited for that lock.
 if exists (
   select 1 from public.driver_suspensions s
   where s.driver_id = current_driver
     and s.lifted_at is null
     and s.starts_at <= clock_timestamp()
     and (s.ends_at is null or s.ends_at > clock_timestamp())
 ) then
   -- Administrative withdrawal, not a driver decline. Commit the withdrawal
   -- with the next dispatch; never change the passenger's trip to accepted.
   update public.trip_driver_offers
      set status = 'superseded', responded_at = clock_timestamp()
    where id = selected_offer.id and driver_id = current_driver and status = 'pending';
   perform public.dispatch_next_trip_offer(p_trip_id);
   return false;
 end if;
 if exists(select 1 from public.trips active where active.assigned_driver_id=current_driver and active.status in ('accepted','driver_arriving','in_progress')) then
 raise exception 'Driver already has an active trip'; end if;
 select v.* into selected_vehicle from public.vehicles v where v.id=p_vehicle_id and v.driver_id=current_driver
 and v.verification_status='approved' and v.is_online=true and v.is_available=true and v.service_type=selected_trip.service_type
 and private.vehicle_matches_trip(v,selected_trip)
 and exists(select 1 from public.vehicle_authorizations a join public.documents d on d.id=a.document_id
 where a.vehicle_id=v.id and a.owner_id=v.driver_id and a.service_type=v.service_type and a.review_status='approved'
 and (a.fecha_caducidad is null or a.fecha_caducidad>=current_date) and d.review_status='approved'
 and d.document_type=case v.service_type when 'taxi' then 'taxi_license' when 'vtc' then 'vtc_authorization' else '' end)
 and lower(btrim(v.service_province))=lower(btrim(selected_trip.pickup_province)) for update;
 if not found then raise exception 'Vehicle does not meet the trip capacity or equipment requirements'; end if;
 if selected_trip.pickup_latitude is null or selected_trip.pickup_longitude is null then raise exception 'Trip pickup GPS coordinates are required'; end if;
 select l.latitude,l.longitude into vehicle_latitude,vehicle_longitude from public.vehicle_locations l
 where l.vehicle_id=selected_vehicle.id and l.driver_id=current_driver and l.updated_at>=now()-interval '120 seconds';
 if not found then raise exception 'A fresh driver GPS position is required to accept this trip'; end if;
 distance_meters:=6371000*2*asin(sqrt(power(sin(radians((vehicle_latitude-selected_trip.pickup_latitude)/2)),2)
 +cos(radians(selected_trip.pickup_latitude))*cos(radians(vehicle_latitude))
 *power(sin(radians((vehicle_longitude-selected_trip.pickup_longitude)/2)),2)));
 if distance_meters>25000 then raise exception 'Pickup is outside the 25 km acceptance radius'; end if;
 update public.trips set assigned_driver_id=current_driver,assigned_vehicle_id=selected_vehicle.id,status='accepted',accepted_at=now(),updated_at=now()
 where id=p_trip_id and status='requested' and assigned_driver_id is null and assigned_vehicle_id is null;
 if not found then raise exception 'Trip request was already accepted'; end if;
 update public.vehicles set is_available=false,updated_at=now() where id=selected_vehicle.id and driver_id=current_driver;
 if not found then raise exception 'Vehicle availability changed; retry the request'; end if;
 update public.trip_driver_offers set status=case when id=selected_offer.id then 'accepted' else 'superseded' end,responded_at=now()
 where driver_id=current_driver and status='pending';
 return true;
end;
$function$;

revoke all on function public.accept_trip_request(uuid, uuid) from public, anon, authenticated, service_role;
grant execute on function public.accept_trip_request(uuid, uuid) to authenticated, service_role;

revoke all on function public.begin_passenger_trip_cancellation(uuid, uuid) from public, anon, authenticated, service_role;
grant execute on function public.begin_passenger_trip_cancellation(uuid, uuid) to service_role;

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

CREATE OR REPLACE FUNCTION public.confirm_passenger_boarding(p_trip_id uuid)
 RETURNS timestamp with time zone
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare t public.trips%rowtype;
begin
  if auth.uid() is not null and not exists (
    select 1 from public.profiles p where p.id=auth.uid() and p.role='passenger'
  ) then
    raise exception 'Passenger profile required' using errcode='42501';
  end if;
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

revoke all on function public.confirm_passenger_boarding(uuid) from public, anon, authenticated, service_role;
grant execute on function public.confirm_passenger_boarding(uuid) to authenticated, service_role;

CREATE OR REPLACE FUNCTION public.confirm_trip_completion_act(p_trip_id uuid)
 RETURNS timestamp with time zone
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare act public.trip_completion_acts%rowtype;
begin
  if auth.uid() is not null and not exists (
    select 1 from public.profiles p where p.id=auth.uid() and p.role='passenger'
  ) then
    raise exception 'Passenger profile required' using errcode='42501';
  end if;
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 select a.* into act from public.trip_completion_acts a join public.trips t on t.id=a.trip_id
 where a.trip_id=p_trip_id and a.passenger_id=auth.uid() and t.status='completed' for update of a;
 if not found then raise exception 'Completed trip act not found for this passenger'; end if;
 if act.passenger_confirmed_at is not null then return act.passenger_confirmed_at; end if;
 update public.trip_completion_acts set passenger_confirmed_at=now(),passenger_confirmed_by=auth.uid() where id=act.id and passenger_confirmed_at is null;
 return now();
end;$function$;

revoke all on function public.confirm_trip_completion_act(uuid) from public, anon, authenticated, service_role;
grant execute on function public.confirm_trip_completion_act(uuid) to authenticated, service_role;

CREATE OR REPLACE FUNCTION public.decline_trip_offer(p_offer_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  current_driver uuid := auth.uid();
  selected_trip_id uuid;
begin
  if auth.uid() is not null and not exists (
    select 1 from public.profiles p where p.id=auth.uid() and p.role='driver'
  ) then
    return false;
  end if;
  if current_driver is null then
    raise exception 'Authentication required';
  end if;

  select o.trip_id into selected_trip_id
    from public.trip_driver_offers o
   where o.id = p_offer_id and o.driver_id = current_driver;

  if not found then
    return false;
  end if;

  perform 1 from public.trips t
   where t.id = selected_trip_id
     and t.status = 'requested'
     and t.assigned_driver_id is null
     and t.assigned_vehicle_id is null
   for update;

  if not found then
    return false;
  end if;

  perform 1 from public.trip_driver_offers o
   where o.id = p_offer_id and o.driver_id = current_driver
   for update;
  if not found then
    return false;
  end if;

  update public.trip_driver_offers
     set status = 'declined', responded_at = now()
   where id = p_offer_id
     and driver_id = current_driver
     and status = 'pending'
     and expires_at > now();

  if not found then
    perform public.dispatch_next_trip_offer(selected_trip_id);
    return false;
  end if;

  perform public.dispatch_next_trip_offer(selected_trip_id);
  return true;
end;
$function$;

revoke all on function public.decline_trip_offer(uuid) from public, anon, authenticated, service_role;
grant execute on function public.decline_trip_offer(uuid) to authenticated, service_role;

revoke all on function public.get_my_trip_offers() from public, anon, authenticated, service_role;
grant execute on function public.get_my_trip_offers() to authenticated, service_role;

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
 if distance_m > 150 then raise exception 'Driver is not within 150 metres of the pickup point'; end if;
 update public.trips set driver_arrived_at=now(),driver_arrival_accuracy_m=p_accuracy_m,updated_at=now()
 where id=p_trip_id;
 return now();
end;$function$;

revoke all on function public.mark_driver_arrived(uuid, numeric) from public, anon, authenticated, service_role;
grant execute on function public.mark_driver_arrived(uuid, numeric) to authenticated, service_role;

CREATE OR REPLACE FUNCTION public.set_vehicle_availability(p_vehicle_id uuid, p_is_available boolean)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  changed boolean;
begin
  if auth.uid() is not null and not exists (
    select 1 from public.profiles p where p.id=auth.uid() and p.role='driver'
  ) then
    return false;
  end if;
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
$function$;

revoke all on function public.set_vehicle_availability(uuid, boolean) from public, anon, authenticated, service_role;
grant execute on function public.set_vehicle_availability(uuid, boolean) to authenticated, service_role;

CREATE OR REPLACE FUNCTION public.update_driver_trip_location(p_trip_id uuid, p_latitude double precision, p_longitude double precision)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if auth.uid() is not null and not exists (
    select 1 from public.profiles p where p.id=auth.uid() and p.role='driver'
  ) then
    return false;
  end if;
  if auth.uid() is null
     or p_latitude is null or p_longitude is null
     or p_latitude < 27 or p_latitude > 44.5
     or p_longitude < -19 or p_longitude > 5.5 then
    return false;
  end if;

  update public.trips
     set driver_latitude = p_latitude,
         driver_longitude = p_longitude,
         driver_location_updated_at = now()
   where id = p_trip_id
     and assigned_driver_id = auth.uid()
     and status in ('accepted', 'driver_arriving', 'in_progress');

  return found;
end;
$function$;

revoke all on function public.update_driver_trip_location(uuid, double precision, double precision) from public, anon, authenticated, service_role;
grant execute on function public.update_driver_trip_location(uuid, double precision, double precision) to authenticated, service_role;

CREATE OR REPLACE FUNCTION public.update_driver_trip_status(p_trip_id uuid, p_new_status text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
   if t.passenger_boarding_confirmed_at is null or t.passenger_boarding_confirmed_by is distinct from t.passenger_id then
     raise exception 'Passenger boarding confirmation is required before starting the trip';
   end if;
   update public.trips set status='in_progress',trip_started_at=coalesce(trip_started_at,now()),updated_at=now() where id=p_trip_id;
 else
   raise exception 'Invalid trip status transition';
 end if;
 return p_new_status;
end;$function$;

revoke all on function public.update_driver_trip_status(uuid, text) from public, anon, authenticated, service_role;
grant execute on function public.update_driver_trip_status(uuid, text) to authenticated, service_role;

CREATE OR REPLACE FUNCTION public.update_my_vehicle_capacity(p_vehicle_id uuid, p_passenger_capacity integer, p_suitcase_capacity integer, p_hand_luggage_capacity integer, p_extra_luggage_capacity integer, p_accepts_pets boolean, p_child_seat_types text[], p_vehicle_category text, p_wheelchair_accessible boolean, p_wheelchair_ramp_or_lift boolean, p_wheelchair_securement_space boolean, p_foldable_wheelchair_storage boolean, p_child_stroller_capacity integer, p_bicycle_capacity integer, p_sports_equipment_capacity integer)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare current_driver uuid:=auth.uid(); claims_equipment boolean; equipment_changed boolean;
begin
  if auth.uid() is not null and not exists (
    select 1 from public.profiles p where p.id=auth.uid() and p.role='driver'
  ) then
    raise exception 'Driver profile required' using errcode='42501';
  end if;
 if current_driver is null then raise exception 'Authentication required'; end if;
 if p_vehicle_category is null or p_vehicle_category not in ('standard','estate','minivan','premium','wheelchair_accessible')
 or p_passenger_capacity is null or p_passenger_capacity not between 1 and 8
 or p_suitcase_capacity is null or p_suitcase_capacity not between 0 and 12
 or p_hand_luggage_capacity is null or p_hand_luggage_capacity not between 0 and 12
 or p_extra_luggage_capacity is null or p_extra_luggage_capacity not between 0 and 12
 or p_accepts_pets is null or p_child_seat_types is null or not(p_child_seat_types<@array['infant','child','booster']::text[])
 or p_wheelchair_accessible is null or p_wheelchair_ramp_or_lift is null or p_wheelchair_securement_space is null or p_foldable_wheelchair_storage is null
 or p_child_stroller_capacity is null or p_child_stroller_capacity not between 0 and 4
 or p_bicycle_capacity is null or p_bicycle_capacity not between 0 and 6
 or p_sports_equipment_capacity is null or p_sports_equipment_capacity not between 0 and 8
 or (p_wheelchair_ramp_or_lift and not p_wheelchair_accessible)
 or (p_wheelchair_securement_space and not p_wheelchair_accessible)
 or (p_vehicle_category='wheelchair_accessible' and not(p_wheelchair_accessible and p_wheelchair_ramp_or_lift and p_wheelchair_securement_space))
 or (p_vehicle_category='minivan' and p_passenger_capacity<6)
 then raise exception 'Provide a valid vehicle category, capacity and equipment'; end if;
 claims_equipment:=p_wheelchair_accessible or p_wheelchair_ramp_or_lift or p_wheelchair_securement_space or p_foldable_wheelchair_storage
 or p_child_stroller_capacity>0 or p_bicycle_capacity>0 or p_sports_equipment_capacity>0;
 select (v.wheelchair_accessible,v.wheelchair_ramp_or_lift,v.wheelchair_securement_space,v.foldable_wheelchair_storage,v.child_stroller_capacity,v.bicycle_capacity,v.sports_equipment_capacity)
 is distinct from
 (p_wheelchair_accessible,p_wheelchair_ramp_or_lift,p_wheelchair_securement_space,p_foldable_wheelchair_storage,p_child_stroller_capacity,p_bicycle_capacity,p_sports_equipment_capacity)
 into equipment_changed from public.vehicles v where v.id=p_vehicle_id and v.driver_id=current_driver and v.is_online=false and v.is_available=false;
 if not found then raise exception 'Vehicle must belong to you and be offline before editing'; end if;
 update public.vehicles set vehicle_category=p_vehicle_category,passenger_capacity=p_passenger_capacity,suitcase_capacity=p_suitcase_capacity,
 hand_luggage_capacity=p_hand_luggage_capacity,extra_luggage_capacity=p_extra_luggage_capacity,accepts_pets=p_accepts_pets,child_seat_types=p_child_seat_types,
 wheelchair_accessible=p_wheelchair_accessible,wheelchair_ramp_or_lift=p_wheelchair_ramp_or_lift,wheelchair_securement_space=p_wheelchair_securement_space,
 foldable_wheelchair_storage=p_foldable_wheelchair_storage,child_stroller_capacity=p_child_stroller_capacity,bicycle_capacity=p_bicycle_capacity,
 sports_equipment_capacity=p_sports_equipment_capacity,
 equipment_verification_status=case when equipment_changed then case when claims_equipment then 'pending' else 'not_required' end else equipment_verification_status end,
 equipment_verified_at=case when equipment_changed then null else equipment_verified_at end,
 equipment_verified_by=case when equipment_changed then null else equipment_verified_by end,
 equipment_verification_notes=case when equipment_changed then null else equipment_verification_notes end,
 updated_at=now()
 where id=p_vehicle_id and driver_id=current_driver and is_online=false and is_available=false;
 if equipment_changed then
   update public.documents set review_status='pending',review_notes='Vehicle equipment declaration changed; evidence review required.',
     reviewed_at=null,reviewed_by=null
   where vehicle_id=p_vehicle_id and owner_id=current_driver and document_type in ('vehicle_equipment_photo','wheelchair_equipment_photo') and review_status='approved';
 end if;
 return true;
end;$function$;

revoke all on function public.update_my_vehicle_capacity(uuid, integer, integer, integer, integer, boolean, text[], text, boolean, boolean, boolean, boolean, integer, integer, integer) from public, anon, authenticated, service_role;
grant execute on function public.update_my_vehicle_capacity(uuid, integer, integer, integer, integer, boolean, text[], text, boolean, boolean, boolean, boolean, integer, integer, integer) to authenticated, service_role;

revoke all on function public.update_my_vehicle_location(uuid, double precision, double precision) from public, anon, authenticated, service_role;
grant execute on function public.update_my_vehicle_location(uuid, double precision, double precision) to authenticated, service_role;

-- No direct client access; existing trusted-server privileges remain unchanged.
alter table private.ride_tariff_change_log enable row level security;
revoke all on table private.ride_tariff_change_log from public, anon, authenticated;
drop policy if exists taxiya_deny_direct_client_access on private.ride_tariff_change_log;
create policy taxiya_deny_direct_client_access on private.ride_tariff_change_log
  as restrictive for all to anon, authenticated using (false) with check (false);

-- No direct client access; existing trusted-server privileges remain unchanged.
alter table public.ride_tariff_audit_log enable row level security;
revoke all on table public.ride_tariff_audit_log from public, anon, authenticated;
drop policy if exists taxiya_deny_direct_client_access on public.ride_tariff_audit_log;
create policy taxiya_deny_direct_client_access on public.ride_tariff_audit_log
  as restrictive for all to anon, authenticated using (false) with check (false);

-- No direct client access; existing trusted-server privileges remain unchanged.
alter table public.ride_tariff_settings enable row level security;
revoke all on table public.ride_tariff_settings from public, anon, authenticated;
drop policy if exists taxiya_deny_direct_client_access on public.ride_tariff_settings;
create policy taxiya_deny_direct_client_access on public.ride_tariff_settings
  as restrictive for all to anon, authenticated using (false) with check (false);

-- No direct client access; existing trusted-server privileges remain unchanged.
alter table public.taxi_meter_tariff_audit enable row level security;
revoke all on table public.taxi_meter_tariff_audit from public, anon, authenticated;
drop policy if exists taxiya_deny_direct_client_access on public.taxi_meter_tariff_audit;
create policy taxiya_deny_direct_client_access on public.taxi_meter_tariff_audit
  as restrictive for all to anon, authenticated using (false) with check (false);

-- No direct client access; existing trusted-server privileges remain unchanged.
alter table public.taxi_meter_tariffs enable row level security;
revoke all on table public.taxi_meter_tariffs from public, anon, authenticated;
drop policy if exists taxiya_deny_direct_client_access on public.taxi_meter_tariffs;
create policy taxiya_deny_direct_client_access on public.taxi_meter_tariffs
  as restrictive for all to anon, authenticated using (false) with check (false);

-- No direct client access; existing trusted-server privileges remain unchanged.
alter table public.taximeter_device_tariff_codes enable row level security;
revoke all on table public.taximeter_device_tariff_codes from public, anon, authenticated;
drop policy if exists taxiya_deny_direct_client_access on public.taximeter_device_tariff_codes;
create policy taxiya_deny_direct_client_access on public.taximeter_device_tariff_codes
  as restrictive for all to anon, authenticated using (false) with check (false);

