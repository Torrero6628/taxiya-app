-- TAXIYA end-to-end driver flow (docs/E2E_TEST_PLAN.md, sections 2-9), at database level.
-- Runs ONLY against a test database (CI local Supabase or TAXIYA-TEST). Every fixture,
-- including auth users, is created inside one transaction and rolled back at the end.
-- Covers: commission balance and top-ups, one vehicle online per driver, offers, double acceptance, GPS arrival,
-- passenger boarding, completion with the 5% commission taken from the driver's prepaid
-- balance (in-car payments), going offline at zero balance, and the rating gate.
begin;
do $$
declare
  passenger uuid := gen_random_uuid();
  driver uuid := gen_random_uuid();
  rival uuid := gen_random_uuid();
  car_a uuid := gen_random_uuid();
  car_b uuid := gen_random_uuid();
  car_r uuid := gen_random_uuid();
  trip uuid := gen_random_uuid();
  next_trip uuid := gen_random_uuid();
  owner_id uuid;
  car uuid;
  permit uuid;
  ok boolean;
  online_count integer;
  pay record;
  failed boolean;
  admin_id uuid := gen_random_uuid();
  req uuid;
  assoc uuid := gen_random_uuid();
  code text;
  before_cents bigint;
begin
  if current_database() is null then raise exception 'no database'; end if;
  -- Bonuses are tested at the end; the balance checks below start from zero.
  update private.taxiya_settings set value = '0' where key = 'welcome_bonus_cents';

  insert into auth.users (id, email, raw_user_meta_data, raw_app_meta_data)
  select id, id::text || '@e2e.invalid',
    '{"role":"passenger","full_name":"E2E","city":"Madrid"}'::jsonb,
    '{"provider":"email","providers":["email"]}'::jsonb
  from unnest(array[passenger, driver, rival, admin_id]) as u(id);
  update public.profiles set role = 'driver' where id in (driver, rival);
  update public.profiles set is_admin = true where id = admin_id;
  update private.taxiya_settings set value = 'in_car' where key = 'payment_mode';

  -- DGT driver record (per driver) is required before any vehicle can be approved.
  insert into public.documents (id, owner_id, vehicle_id, document_type, review_status, issued_on, expires_on, validity_type)
  select gen_random_uuid(), o, null, 'dgt_driver_record', 'approved', current_date - 30, current_date + 365, 'fixed'
    from unnest(array[driver, rival]) as o;
  -- Driver has two approved VTC vehicles (A, B); the rival has one (R).
  for owner_id, car in select * from (values (driver, car_a), (driver, car_b), (rival, car_r)) as x(o, c) loop
    insert into public.vehicles
      (id, driver_id, service_type, make, model, plate_number, permit_reference, service_province,
       verification_status, vehicle_category, passenger_capacity, suitcase_capacity,
       hand_luggage_capacity, extra_luggage_capacity)
    values (car, owner_id, 'vtc', 'E2E', 'E2E', 'E2E-' || left(car::text, 8), 'E2E-' || left(car::text, 8),
       'Madrid', 'pending', 'standard', 4, 4, 4, 4);
    permit := gen_random_uuid();
    insert into public.documents (id, owner_id, vehicle_id, document_type, review_status, issued_on, expires_on, validity_type)
    values
      (permit, owner_id, car, 'vtc_authorization', 'approved', current_date - 30, current_date + 365, 'fixed'),
      (gen_random_uuid(), owner_id, car, 'driving_license', 'approved', current_date - 30, current_date + 365, 'fixed'),
      (gen_random_uuid(), owner_id, car, 'insurance', 'approved', current_date - 30, current_date + 365, 'fixed'),
      (gen_random_uuid(), owner_id, car, 'itv', 'approved', current_date - 30, current_date + 365, 'fixed');
    insert into public.vehicle_authorizations
      (vehicle_id, owner_id, document_id, service_type, numero_autorizacion, organismo_emisor,
       municipio, provincia, comunidad_autonoma, fecha_expedicion, fecha_caducidad, validity_type, review_status)
    values (car, owner_id, permit, 'vtc', 'E2E-' || left(car::text, 8), 'E2E', 'Madrid', 'Madrid', 'Madrid',
       current_date - 30, current_date + 365, 'fixed', 'approved');
    update public.vehicles
       set verification_status = 'approved',
           verification_checklist = '{"local_compliance_verified":true,"official_authorization_verified":true}'::jsonb
     where id = car;
  end loop;

  -- 4a. Commission balance: no balance, no going online.
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  perform set_config('request.jwt.claim.sub', driver::text, true);
  failed := false;
  begin
    perform public.set_vehicle_availability(car_a, true);
  exception when others then failed := sqlerrm like 'BALANCE_REQUIRED%';
  end;
  if not failed then raise exception 'E2E 4a: driver went online with no commission balance'; end if;
  -- Top-ups: the driver reports a bank transfer, an admin confirms it.
  req := public.request_balance_topup(1000, 'E2E-TRANSFER-1');
  perform set_config('request.jwt.claim.sub', rival::text, true);
  perform public.process_balance_topup(public.request_balance_topup(2000, 'E2E-TRANSFER-R'), admin_id, true, null);
  perform set_config('request.jwt.claim.sub', driver::text, true);
  if public.process_balance_topup(req, admin_id, true, 'ok') <> 'confirmed' then raise exception 'E2E 4a: top-up not confirmed'; end if;
  if public.driver_balance_cents(driver) <> 1000 then raise exception 'E2E 4a: balance should be 10.00'; end if;
  failed := false;
  begin
    perform public.process_balance_topup(req, admin_id, true, null);
  exception when others then failed := sqlerrm like 'TOPUP_ALREADY_PROCESSED%';
  end;
  if not failed then raise exception 'E2E 4a: a top-up was credited twice'; end if;
  -- Bring the balance to exactly one commission (1.00) so this trip uses it up.
  insert into public.driver_commission_ledger(driver_id, kind, amount_cents, note, created_by)
  values (driver, 'adjustment', -900, 'E2E', admin_id);

  -- 4. Going online: one vehicle per driver.
  if public.set_vehicle_availability(car_a, true) is distinct from true then raise exception 'E2E 4: car A could not go online'; end if;
  if public.set_vehicle_availability(car_b, true) is distinct from true then raise exception 'E2E 4: car B could not go online'; end if;
  select count(*) into online_count from public.vehicles where driver_id = driver and is_online;
  if online_count <> 1 or not exists (select 1 from public.vehicles where id = car_b and is_online) then
    raise exception 'E2E 4: expected only car B online, found %', online_count;
  end if;
  perform set_config('request.jwt.claim.sub', rival::text, true);
  if public.set_vehicle_availability(car_r, true) is distinct from true then raise exception 'E2E 4: rival could not go online'; end if;

  failed := false;
  begin
    update public.vehicles set is_online = true, is_available = true where id = car_a;
  exception when unique_violation then failed := true;
  end;
  if not failed then raise exception 'E2E 4: database allowed two online vehicles for one driver'; end if;

  -- Fresh GPS: driver B right at the pickup, rival 2 km away.
  insert into public.vehicle_locations(vehicle_id, driver_id, latitude, longitude, updated_at)
  values (car_b, driver, 40.41680, -3.70380, now()), (car_r, rival, 40.43480, -3.70380, now());

  -- 5. Passenger trip (created by the trusted server, as /api/trips/book does). No real card or charge.
  perform set_config('request.jwt.claim.role', 'service_role', true);
  perform set_config('request.jwt.claim.sub', passenger::text, true);
  insert into public.trips(id, passenger_id, pickup_address, destination_address, service_type, status,
     pickup_province, pickup_latitude, pickup_longitude, fare_calculation_mode, vehicle_category,
     fare_source, quoted_fare_cents)
  values (trip, passenger, 'E2E pickup', 'E2E destination', 'vtc', 'requested', 'Madrid',
     40.41680, -3.70380, 'fixed_quote', 'standard', 'server_vtc_quote', 2000);
  update public.trips set payment_method = 'in_car_card' where id = trip;
  if not exists (select 1 from public.trip_driver_offers where trip_id = trip and driver_id = driver and vehicle_id = car_b and status = 'pending') then
    raise exception 'E2E 5: nearest driver (car B) did not get the offer';
  end if;

  -- 6. Acceptance: the rival cannot take it, the driver can, and only once.
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  perform set_config('request.jwt.claim.sub', rival::text, true);
  if public.accept_trip_request(trip, car_r) is distinct from false then raise exception 'E2E 6: rival accepted without an offer'; end if;
  perform set_config('request.jwt.claim.sub', driver::text, true);
  if public.accept_trip_request(trip, car_b) is distinct from true then raise exception 'E2E 6: driver could not accept'; end if;
  failed := false;
  begin
    perform public.accept_trip_request(trip, car_b);
  exception when others then failed := true;
  end;
  if not failed then raise exception 'E2E 6: the same trip was accepted twice'; end if;
  if not exists (select 1 from public.trips where id = trip and status = 'accepted' and assigned_driver_id = driver and assigned_vehicle_id = car_b) then
    raise exception 'E2E 6: trip not assigned to driver B';
  end if;
  -- An active trip blocks switching to the other vehicle.
  if public.set_vehicle_availability(car_a, true) is distinct from false then raise exception 'E2E 6: vehicle switch allowed during a trip'; end if;

  -- 7. Trip: on the way, GPS arrival within 150 m, passenger boarding, start.
  if public.update_driver_trip_status(trip, 'driver_arriving') is distinct from 'driver_arriving' then raise exception 'E2E 7: driver_arriving'; end if;
  if public.update_driver_trip_location(trip, 40.41685, -3.70385) is distinct from true then raise exception 'E2E 7: driver GPS update'; end if;
  perform public.mark_driver_arrived(trip, 10);
  perform set_config('request.jwt.claim.sub', passenger::text, true);
  perform public.confirm_passenger_boarding(trip);
  perform set_config('request.jwt.claim.sub', driver::text, true);
  if public.update_driver_trip_status(trip, 'in_progress') is distinct from 'in_progress' then raise exception 'E2E 7: start'; end if;

  -- 8. Completion with the 5% commission: 20.00 EUR -> 1.00 fee, 19.00 to the driver.
  -- The driver belongs to a taxi association that gets 1% of the fare out of TAXIYA's 5%.
  insert into public.taxi_associations(id, name, zone, share_bps) values (assoc, 'E2E Asociación ' || assoc, 'Albir', 100);
  insert into public.association_members(driver_id, association_id) values (driver, assoc);
  if public.complete_driver_trip(trip) is distinct from 'completed' then raise exception 'E2E 8: completion'; end if;
  select amount_cents, platform_fee_cents, driver_payout_cents, commission_bps into pay from public.trip_payments where trip_id = trip;
  if pay.amount_cents <> 2000 or pay.platform_fee_cents <> 100 or pay.driver_payout_cents <> 1900 or pay.commission_bps <> 500 then
    raise exception 'E2E 8: wrong split % / % / % / %', pay.amount_cents, pay.platform_fee_cents, pay.driver_payout_cents, pay.commission_bps;
  end if;
  if not exists (select 1 from public.trips where id = trip and status = 'completed' and platform_commission_percent = 5 and final_fare_cents = 2000) then
    raise exception 'E2E 8: trip totals';
  end if;
  if not exists (select 1 from public.trip_completion_acts where trip_id = trip) then raise exception 'E2E 8: completion act missing'; end if;
  -- In-car payment: the driver already holds the fare; 5% comes off the balance (1.00 -> 0.00).
  if exists (select 1 from public.driver_payouts where trip_id = trip) then raise exception 'E2E 8: no platform payout in in-car mode'; end if;
  if not exists (select 1 from public.driver_commission_ledger where trip_id = trip and kind = 'commission' and amount_cents = -100) then
    raise exception 'E2E 8: commission not charged to the balance';
  end if;
  if public.driver_balance_cents(driver) <> 0 then raise exception 'E2E 8: balance should be 0.00'; end if;
  -- Balance used up: the driver goes offline until the next top-up.
  if exists (select 1 from public.vehicles where driver_id = driver and (is_online or is_available)) then
    raise exception 'E2E 8: driver stayed online with no balance';
  end if;
  perform set_config('request.jwt.claim.sub', passenger::text, true);
  if public.set_trip_payment_method(trip, 'in_car_cash') is distinct from false then raise exception 'E2E 8: passenger changed payment after the trip'; end if;
  perform set_config('request.jwt.claim.sub', driver::text, true);
  if public.set_trip_payment_method(trip, 'in_car_cash') is distinct from true then raise exception 'E2E 8: driver could not record cash'; end if;
  -- Not enough cash: part cash, part card. Only the driver records it; the commission does not change.
  perform set_config('request.jwt.claim.sub', passenger::text, true);
  if public.set_trip_payment_method(trip, 'in_car_mixed') is distinct from false then raise exception 'E2E 8: passenger recorded a mixed payment'; end if;
  perform set_config('request.jwt.claim.sub', driver::text, true);
  if public.set_trip_payment_method(trip, 'in_car_mixed') is distinct from true then raise exception 'E2E 8: driver could not record a mixed payment'; end if;
  if (select sum(amount_cents) from public.driver_commission_ledger where trip_id = trip) <> -100 then raise exception 'E2E 8: payment change altered the commission'; end if;
  -- Association share: 1% of the fare, recorded once per trip; the driver still paid exactly 5%.
  if (select amount_cents from public.association_ledger where trip_id = trip and association_id = assoc) <> round(pay.amount_cents * 100 / 10000.0) then
    raise exception 'E2E 8: association share missing or wrong';
  end if;

  -- 9. Rating gate: no new trip until the passenger rates; rating releases the payout.
  perform set_config('request.jwt.claim.role', 'service_role', true);
  perform set_config('request.jwt.claim.sub', passenger::text, true);
  failed := false;
  begin
    insert into public.trips(id, passenger_id, pickup_address, destination_address, service_type, status,
       pickup_province, pickup_latitude, pickup_longitude, fare_calculation_mode, vehicle_category, fare_source, quoted_fare_cents)
    values (next_trip, passenger, 'E2E 2', 'E2E 2', 'vtc', 'requested', 'Madrid', 40.41680, -3.70380, 'fixed_quote', 'standard', 'server_vtc_quote', 1500);
  exception when others then
    failed := sqlerrm like 'RATING_REQUIRED%';
  end;
  if not failed then raise exception 'E2E 9: new trip allowed before rating'; end if;
  insert into public.trip_ratings(trip_id, passenger_id, driver_id, stars, comment) values (trip, passenger, driver, 5, 'E2E');
  insert into public.trips(id, passenger_id, pickup_address, destination_address, service_type, status,
     pickup_province, pickup_latitude, pickup_longitude, fare_calculation_mode, vehicle_category, fare_source, quoted_fare_cents)
  values (next_trip, passenger, 'E2E 2', 'E2E 2', 'vtc', 'requested', 'Madrid', 40.41680, -3.70380, 'fixed_quote', 'standard', 'server_vtc_quote', 1500);

  -- 10. Welcome bonus: credited once when a vehicle is approved.
  update private.taxiya_settings set value = '1500' where key = 'welcome_bonus_cents';
  before_cents := public.driver_balance_cents(rival);
  update public.vehicles set verification_status = 'pending' where id = car_r;
  update public.vehicles set verification_status = 'approved' where id = car_r;
  update public.vehicles set verification_status = 'pending' where id = car_r;
  update public.vehicles set verification_status = 'approved' where id = car_r;
  if public.driver_balance_cents(rival) - before_cents <> 1500 then raise exception 'E2E 10: welcome bonus not credited exactly once'; end if;

  -- 11. Referral: the rival joined with the driver's code; after N trips both get the bonus.
  update private.taxiya_settings set value = '1' where key = 'referral_min_trips';
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  perform set_config('request.jwt.claim.sub', driver::text, true);
  code := public.get_my_referral_code();
  if code !~ '^[A-Z0-9]{8}$' or public.get_my_referral_code() <> code then raise exception 'E2E 11: referral code'; end if;
  if public.claim_referral(code) is distinct from false then raise exception 'E2E 11: self referral accepted'; end if;
  perform set_config('request.jwt.claim.sub', rival::text, true);
  if public.claim_referral('NOSUCH00') is distinct from false then raise exception 'E2E 11: unknown code accepted'; end if;
  if public.claim_referral(code) is distinct from true then raise exception 'E2E 11: referral not claimed'; end if;
  if public.claim_referral(code) is distinct from false then raise exception 'E2E 11: referral claimed twice'; end if;
  before_cents := public.driver_balance_cents(driver);
  insert into public.driver_commission_ledger(driver_id, kind, amount_cents, trip_id, note) values (rival, 'commission', -75, next_trip, 'E2E');
  if public.driver_balance_cents(driver) - before_cents <> 1000 then raise exception 'E2E 11: inviter bonus missing'; end if;
  if not exists (select 1 from public.driver_commission_ledger where driver_id = rival and bonus_key like 'referral:%:invited' and amount_cents = 1000) then
    raise exception 'E2E 11: invited driver bonus missing';
  end if;
  if (select rewarded_at from public.driver_referrals where referred_id = rival) is null then raise exception 'E2E 11: referral not marked rewarded'; end if;

  -- 12. Booking for a later day and its chat.
  perform set_config('request.jwt.claim.role', 'service_role', true);
  update public.trips set status = 'cancelled' where passenger_id = passenger and status in ('requested','accepted','driver_arriving');
  insert into public.trip_reservations(id, passenger_id, pickup_at, time_zone, pickup_address, destination_address, pickup_province, pickup_latitude, pickup_longitude, payment_method)
    values ('0b0b0b0b-0000-4000-8000-000000000001', passenger, now() + interval '3 days', 'Europe/Madrid', 'Hotel Bali', 'Aeropuerto', (select service_province from public.vehicles where driver_id = rival limit 1), 38.54, -0.14, 'in_car_cash');
  -- These test cars are VTC: they must not get a booking of an official taxi.
  begin
    perform public.take_reservation(rival, '0b0b0b0b-0000-4000-8000-000000000001');
    raise exception 'E2E 12: a VTC took a taxi booking';
  exception when others then if sqlerrm <> 'NOT_ALLOWED' then raise; end if; end;
  update public.trip_reservations set status = 'taken', driver_id = rival, vehicle_id = car_r where id = '0b0b0b0b-0000-4000-8000-000000000001';
  begin
    perform public.take_reservation(driver, '0b0b0b0b-0000-4000-8000-000000000001');
    raise exception 'E2E 12: booking taken twice';
  exception when others then if sqlerrm <> 'ALREADY_TAKEN' then raise; end if; end;
  if (select count(*) from public.ride_chat_access(rival, null, '0b0b0b0b-0000-4000-8000-000000000001')) <> 1 then raise exception 'E2E 12: driver has no chat'; end if;
  if (select count(*) from public.ride_chat_access(driver, null, '0b0b0b0b-0000-4000-8000-000000000001')) <> 0 then raise exception 'E2E 12: stranger reads the chat'; end if;
  begin
    perform public.start_reservation(rival, '0b0b0b0b-0000-4000-8000-000000000001');
    raise exception 'E2E 12: started three days early';
  exception when others then if sqlerrm <> 'TOO_EARLY' then raise; end if; end;
  if has_table_privilege('authenticated', 'public.ride_messages', 'select') or has_table_privilege('authenticated', 'public.trip_fare_checks', 'select') then raise exception 'E2E 12: chat or fare notes readable from the browser'; end if;

  raise notice 'TAXIYA E2E driver flow: all checks passed';
end;
$$;
rollback;
