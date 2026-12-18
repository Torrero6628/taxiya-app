-- Exported from the live Supabase project (applied directly, not previously in GitHub).

alter table public.taximeter_devices
  add column if not exists tariff_id uuid references public.taxi_meter_tariffs(id) on delete restrict;

alter table public.taximeter_readings
  alter column tariff_id type uuid using case when tariff_id ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$' then tariff_id::uuid else null end;

alter table public.taximeter_readings
  add constraint taximeter_readings_tariff_id_fkey
  foreign key (tariff_id) references public.taxi_meter_tariffs(id) on delete restrict;

alter table public.trips
  add column if not exists meter_tariff_id uuid references public.taxi_meter_tariffs(id) on delete restrict;

create index if not exists taximeter_devices_tariff_id_idx on public.taximeter_devices(tariff_id);
create index if not exists taximeter_readings_tariff_id_idx on public.taximeter_readings(tariff_id);
create index if not exists trips_meter_tariff_id_idx on public.trips(meter_tariff_id);

create or replace function public.record_verified_taximeter_reading(
  p_provider text, p_device_id text, p_provider_event_id text, p_trip_id uuid,
  p_fare_cents integer, p_currency text, p_tariff_id text, p_distance_meters integer,
  p_meter_started_at timestamp with time zone, p_meter_ended_at timestamp with time zone
) returns text
language plpgsql
security definer
set search_path to ''
as $function$
declare
  device_row record;
  trip_row record;
  vehicle_row record;
  tariff_row record;
  existing_row record;
  supplied_tariff_id uuid;
begin
  if p_provider is null
     or p_provider not in ('spartan_titan', 'taxitronic', 'hale', 'other')
     or nullif(btrim(p_device_id), '') is null
     or nullif(btrim(p_provider_event_id), '') is null
     or p_trip_id is null
     or p_fare_cents is null or p_fare_cents < 1 or p_fare_cents > 10000000
     or p_currency is distinct from 'EUR'
     or p_meter_ended_at is null
     or (p_meter_started_at is not null and p_meter_started_at > p_meter_ended_at)
     or (p_distance_meters is not null and p_distance_meters < 0)
     or p_tariff_id is null
     or p_tariff_id !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$' then
    raise exception 'Invalid taximeter reading or missing tariff identifier';
  end if;
  supplied_tariff_id := p_tariff_id::uuid;

  perform pg_advisory_xact_lock(hashtext(p_provider), hashtext(p_provider_event_id));

  select r.device_id, r.trip_id, r.fare_cents, r.meter_ended_at
    into existing_row
    from public.taximeter_readings r
   where r.provider = p_provider and r.provider_event_id = p_provider_event_id;
  if found then
    if existing_row.device_id = p_device_id and existing_row.trip_id = p_trip_id
       and existing_row.fare_cents = p_fare_cents and existing_row.meter_ended_at = p_meter_ended_at then
      return 'duplicate';
    end if;
    raise exception 'Taximeter event identifier was already used';
  end if;

  select t.id, t.status, t.service_type, t.assigned_driver_id, t.assigned_vehicle_id,
         t.fare_source, t.meter_final_fare_cents, t.pickup_province
    into trip_row
    from public.trips t where t.id = p_trip_id for update;
  if not found or trip_row.service_type <> 'taxi' or trip_row.status <> 'in_progress'
     or trip_row.assigned_vehicle_id is null or trip_row.fare_source is not null
     or trip_row.meter_final_fare_cents is not null then
    raise exception 'Taximeter device does not match an unfinished taxi trip';
  end if;

  select d.id, d.vehicle_id, d.provider, d.active_trip_id, d.tariff_id
    into device_row
    from public.taximeter_devices d
   where d.device_id = p_device_id and d.provider = p_provider and d.is_active = true
   for update;
  if not found then raise exception 'Unknown or inactive taximeter device'; end if;

  if device_row.active_trip_id is distinct from p_trip_id
     or trip_row.assigned_vehicle_id is distinct from device_row.vehicle_id then
    raise exception 'Taximeter device is not bound to this active trip';
  end if;
  if device_row.tariff_id is null or device_row.tariff_id is distinct from supplied_tariff_id then
    raise exception 'Taximeter tariff does not match the tariff assigned to this device';
  end if;

  select v.id, v.driver_id, v.service_type, v.verification_status,
         v.service_province, v.service_autonomous_community, v.service_area
    into vehicle_row
    from public.vehicles v
   where v.id = device_row.vehicle_id;
  if not found or vehicle_row.driver_id is distinct from trip_row.assigned_driver_id
     or vehicle_row.service_type <> 'taxi' or vehicle_row.verification_status <> 'approved' then
    raise exception 'Taximeter vehicle is not approved for this driver';
  end if;

  select x.* into tariff_row
    from public.taxi_meter_tariffs x
   where x.id = supplied_tariff_id
     and x.status = 'active'
     and x.currency = 'EUR'
     and x.effective_from <= (p_meter_ended_at at time zone 'Europe/Madrid')::date
     and (x.effective_to is null or x.effective_to >= (p_meter_ended_at at time zone 'Europe/Madrid')::date)
     and lower(unaccent(x.province)) = lower(unaccent(coalesce(vehicle_row.service_province, '')))
     and lower(unaccent(x.province)) = lower(unaccent(coalesce(trip_row.pickup_province, '')))
     and (
       (x.jurisdiction_type = 'province')
       or (x.jurisdiction_type = 'municipality'
           and lower(unaccent(x.jurisdiction_name)) = lower(unaccent(coalesce(vehicle_row.service_area, ''))))
       or (x.jurisdiction_type = 'autonomous_community'
           and lower(unaccent(x.jurisdiction_name)) = lower(unaccent(coalesce(vehicle_row.service_autonomous_community, ''))))
     )
   for share;
  if not found then
    raise exception 'Taximeter tariff is not active for this vehicle territory and reading date';
  end if;

  insert into public.taximeter_readings (
    provider, provider_event_id, device_id, vehicle_id, trip_id,
    fare_cents, currency, tariff_id, distance_meters, meter_started_at, meter_ended_at
  ) values (
    p_provider, p_provider_event_id, p_device_id, device_row.vehicle_id, p_trip_id,
    p_fare_cents, p_currency, supplied_tariff_id, p_distance_meters, p_meter_started_at, p_meter_ended_at
  );

  update public.trips
     set fare_source = 'verified_taximeter',
         meter_final_fare_cents = p_fare_cents,
         meter_tariff_id = supplied_tariff_id,
         meter_verified_at = now(),
         meter_source = p_provider || ':' || p_device_id,
         updated_at = now()
   where id = p_trip_id and status = 'in_progress'
     and fare_source is null and meter_final_fare_cents is null;
  if not found then raise exception 'Taximeter reading could not be attached to the trip'; end if;
  return 'recorded';
end;
$function$;

create or replace function public.require_taximeter_before_taxi_trip_start()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
declare
  meter_row record;
  vehicle_row record;
  tariff_row record;
begin
  if new.service_type <> 'taxi' or new.status <> 'in_progress' then return new; end if;
  if tg_op = 'UPDATE' and old.status = 'in_progress'
     and old.assigned_vehicle_id is not distinct from new.assigned_vehicle_id
     and old.assigned_driver_id is not distinct from new.assigned_driver_id
     and old.service_type is not distinct from new.service_type then
    return new;
  end if;
  if new.assigned_vehicle_id is null or new.assigned_driver_id is null then
    raise exception 'A verified taxi vehicle and driver are required before starting the trip';
  end if;

  select v.id, v.driver_id, v.service_type, v.verification_status,
         v.service_province, v.service_autonomous_community, v.service_area
    into vehicle_row
    from public.vehicles v
   where v.id = new.assigned_vehicle_id;
  if not found or vehicle_row.driver_id is distinct from new.assigned_driver_id
     or vehicle_row.service_type <> 'taxi' or vehicle_row.verification_status <> 'approved' then
    raise exception 'Taxi vehicle is not approved for this driver';
  end if;

  select d.id, d.active_trip_id, d.tariff_id
    into meter_row
    from public.taximeter_devices d
   where d.vehicle_id = new.assigned_vehicle_id and d.is_active = true
   for update;
  if not found then raise exception 'A registered active taximeter is required before starting a taxi trip'; end if;
  if meter_row.active_trip_id is not null and meter_row.active_trip_id is distinct from new.id then
    raise exception 'This taximeter is already assigned to another active trip';
  end if;
  if meter_row.tariff_id is null then
    raise exception 'An official active tariff must be assigned to this taximeter before starting a taxi trip';
  end if;

  select x.* into tariff_row
    from public.taxi_meter_tariffs x
   where x.id = meter_row.tariff_id and x.status = 'active' and x.currency = 'EUR'
     and x.effective_from <= (now() at time zone 'Europe/Madrid')::date
     and (x.effective_to is null or x.effective_to >= (now() at time zone 'Europe/Madrid')::date)
     and lower(unaccent(x.province)) = lower(unaccent(coalesce(vehicle_row.service_province, '')))
     and (
       x.jurisdiction_type = 'province'
       or (x.jurisdiction_type = 'municipality'
           and lower(unaccent(x.jurisdiction_name)) = lower(unaccent(coalesce(vehicle_row.service_area, ''))))
       or (x.jurisdiction_type = 'autonomous_community'
           and lower(unaccent(x.jurisdiction_name)) = lower(unaccent(coalesce(vehicle_row.service_autonomous_community, ''))))
     );
  if not found then
    raise exception 'Assigned taximeter tariff is not active for the vehicle territory today';
  end if;
  return new;
end;
$function$;

create or replace function public.complete_driver_trip(p_trip_id uuid)
returns text
language plpgsql
security definer
set search_path to ''
as $function$
declare
  trip_row record;
  fare_cents integer;
  fee_cents integer;
  payout_cents integer;
  payment_row record;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  perform pg_advisory_xact_lock(7242026, 41004);
  select t.id, t.passenger_id, t.assigned_driver_id, t.assigned_vehicle_id,
         t.status, t.service_type, t.quoted_fare_cents, t.meter_final_fare_cents,
         t.meter_verified_at, t.meter_source, t.fare_source, t.final_fare_cents,
         t.meter_tariff_id
    into trip_row
    from public.trips t where t.id = p_trip_id and t.assigned_driver_id = auth.uid()
   for update;
  if not found then raise exception 'Trip not found or not assigned to this driver'; end if;
  if trip_row.status <> 'in_progress' or trip_row.final_fare_cents is not null then
    raise exception 'Only an unfinished in-progress trip can be completed';
  end if;
  if trip_row.service_type = 'taxi' then
    if trip_row.fare_source <> 'verified_taximeter'
       or trip_row.meter_final_fare_cents is null or trip_row.meter_final_fare_cents < 1
       or trip_row.meter_verified_at is null or nullif(btrim(trip_row.meter_source), '') is null
       or trip_row.meter_tariff_id is null
       or not exists (
         select 1 from public.taximeter_readings r
          where r.trip_id = trip_row.id and r.tariff_id = trip_row.meter_tariff_id
            and r.fare_cents = trip_row.meter_final_fare_cents
       )
       or not exists (
         select 1 from public.taxi_meter_tariffs x
          where x.id = trip_row.meter_tariff_id and x.status = 'active'
            and x.effective_from <= (now() at time zone 'Europe/Madrid')::date
            and (x.effective_to is null or x.effective_to >= (now() at time zone 'Europe/Madrid')::date)
       ) then
      raise exception 'Taxi completion requires a verified reading from the assigned active official tariff. Manual fare entry is not accepted.';
    end if;
    fare_cents := trip_row.meter_final_fare_cents;
  elsif trip_row.service_type = 'vtc' then
    if trip_row.fare_source <> 'server_vtc_quote' or trip_row.quoted_fare_cents is null or trip_row.quoted_fare_cents < 1 then
      raise exception 'VTC completion requires a locked server-generated fare quote.';
    end if;
    fare_cents := trip_row.quoted_fare_cents;
  else
    raise exception 'Unsupported trip service type';
  end if;
  if fare_cents > 10000000 then raise exception 'Fare exceeds the permitted maximum'; end if;
  fee_cents := round(fare_cents::numeric * 500 / 10000)::integer;
  payout_cents := fare_cents - fee_cents;
  update public.trips set status = 'completed', final_fare_cents = fare_cents,
    platform_fee_cents = fee_cents, driver_payout_cents = payout_cents,
    platform_commission_percent = 5, completed_at = now(), updated_at = now()
   where id = p_trip_id and assigned_driver_id = auth.uid()
     and status = 'in_progress' and final_fare_cents is null;
  if not found then raise exception 'Trip completion conflict; refresh and try again'; end if;
  insert into public.trip_payments (
    trip_id, passenger_id, driver_id, currency, amount_cents,
    platform_fee_cents, driver_payout_cents, commission_bps,
    commission_percent, payment_status, payment_provider
  ) values (
    trip_row.id, trip_row.passenger_id, trip_row.assigned_driver_id, 'EUR',
    fare_cents, fee_cents, payout_cents, 500, 5, 'pending', 'stripe'
  ) on conflict (trip_id) do nothing;
  select p.passenger_id, p.driver_id, p.amount_cents, p.platform_fee_cents,
         p.driver_payout_cents, p.commission_bps, p.commission_percent
    into payment_row from public.trip_payments p where p.trip_id = trip_row.id for update;
  if not found or payment_row.passenger_id <> trip_row.passenger_id
     or payment_row.driver_id is distinct from trip_row.assigned_driver_id
     or payment_row.amount_cents <> fare_cents or payment_row.platform_fee_cents <> fee_cents
     or payment_row.driver_payout_cents <> payout_cents
     or payment_row.commission_bps <> 500 or payment_row.commission_percent <> 5 then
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
$function$;

revoke all on function public.record_verified_taximeter_reading(text,text,text,uuid,integer,text,text,integer,timestamp with time zone,timestamp with time zone) from public, anon, authenticated;
grant execute on function public.record_verified_taximeter_reading(text,text,text,uuid,integer,text,text,integer,timestamp with time zone,timestamp with time zone) to service_role;
