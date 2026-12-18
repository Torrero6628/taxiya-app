-- Clean-room database integration assertions.
-- Executed after replaying every committed migration into a fresh local Supabase.

do $$
declare
  missing_table text;
  unsafe_table text;
  bad_function text;
  commission_default text;
begin
  select required.name into missing_table
  from (values
    ('profiles'), ('vehicles'), ('documents'), ('trips'),
    ('trip_payments'), ('trip_driver_offers'), ('vehicle_locations'),
    ('taximeter_devices'), ('taximeter_readings')
  ) as required(name)
  where to_regclass('public.' || required.name) is null
  limit 1;

  if missing_table is not null then
    raise exception 'Missing required public table after migrations: %', missing_table;
  end if;

  select c.relname into unsafe_table
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public'
    and c.relkind = 'r'
    and c.relrowsecurity = false
  limit 1;

  if unsafe_table is not null then
    raise exception 'RLS is disabled on exposed public table: %', unsafe_table;
  end if;

  select p.proname into bad_function
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.prosecdef
    and has_function_privilege('anon', p.oid, 'execute')
  limit 1;

  if bad_function is not null then
    raise exception 'SECURITY DEFINER function is executable by anon: %', bad_function;
  end if;

  select p.proname into bad_function
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.prosecdef
    and has_function_privilege('authenticated', p.oid, 'execute')
    and position('auth.uid()' in lower(pg_get_functiondef(p.oid))) = 0
  limit 1;

  if bad_function is not null then
    raise exception 'Authenticated SECURITY DEFINER function lacks auth.uid() ownership check: %', bad_function;
  end if;

  if has_function_privilege('anon', 'public.update_driver_trip_location(uuid,double precision,double precision)', 'execute') then
    raise exception 'Trip GPS update RPC must not be executable by anon';
  end if;

  if not has_function_privilege('authenticated', 'public.update_driver_trip_location(uuid,double precision,double precision)', 'execute') then
    raise exception 'Authenticated drivers must retain access to the trip GPS update RPC';
  end if;

  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.trip_payments'::regclass
      and conname = 'trip_payments_fee_split_check'
      and convalidated
  ) then
    raise exception 'Validated payment split constraint (5%% current, 10%% legacy only) is missing';
  end if;

  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.vehicles'::regclass
      and conname = 'vehicles_service_province_es_check'
      and convalidated
  ) then
    raise exception 'Validated Spanish vehicle province constraint is missing';
  end if;

  if not exists (
    select 1 from storage.buckets
    where id = 'taxiya-driver-documents'
      and public = false
      and file_size_limit = 10485760
  ) then
    raise exception 'Private driver-document bucket or 10 MiB limit is missing';
  end if;

  select column_default into commission_default
  from information_schema.columns
  where table_schema = 'public'
    and table_name = 'trip_payments'
    and column_name = 'commission_bps';

  if commission_default is null or commission_default !~ '^500([^0-9]|$)' then
    raise exception 'trip_payments commission_bps default is not 500 (5 percent): %', commission_default;
  end if;

  if not exists (
    select 1 from pg_proc
    where oid = to_regprocedure('public.update_my_vehicle_location(uuid,double precision,double precision)')
  ) then
    raise exception 'Driver GPS update RPC is missing';
  end if;

  if not exists (
    select 1 from pg_proc
    where oid = to_regprocedure('public.find_nearest_available_drivers(uuid,integer,integer)')
  ) then
    raise exception 'GPS dispatch RPC is missing';
  end if;

  if has_function_privilege('authenticated', 'public.find_nearest_available_drivers(uuid,integer,integer)', 'execute')
     or has_function_privilege('anon', 'public.find_nearest_available_drivers(uuid,integer,integer)', 'execute') then
    raise exception 'Internal GPS dispatch RPC is exposed to client roles';
  end if;

  if to_regclass('public.passenger_saved_places') is null then
    raise exception 'Passenger saved places table is missing';
  end if;

  if not (select relrowsecurity from pg_class where oid = 'public.passenger_saved_places'::regclass) then
    raise exception 'Passenger saved places table must have RLS enabled';
  end if;

  if not has_column_privilege('authenticated', 'public.profiles', 'full_name', 'update')
     or not has_column_privilege('authenticated', 'public.profiles', 'phone', 'update')
     or not has_column_privilege('authenticated', 'public.profiles', 'city', 'update') then
    raise exception 'Passengers must be able to update their basic profile fields';
  end if;

  if has_column_privilege('authenticated', 'public.profiles', 'role', 'update')
     or has_column_privilege('authenticated', 'public.profiles', 'stripe_customer_id', 'update')
     or has_column_privilege('authenticated', 'public.profiles', 'stripe_default_payment_method_id', 'update') then
    raise exception 'Client users must not update profile roles or Stripe identifiers';
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'passenger_saved_places'
      and policyname = 'Passengers can read their saved places'
  ) or not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'passenger_saved_places'
      and policyname = 'Passengers can add their saved places'
  ) or not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'passenger_saved_places'
      and policyname = 'Passengers can delete their saved places'
  ) then
    raise exception 'Passenger saved places owner-scoped RLS policies are incomplete';
  end if;
end;
$$;

-- End-to-end suspension test. This is executed ONLY against a clean local
-- Supabase test database after PR #24 and PR #23 migrations have been replayed.
-- Roll back every fixture, including auth users.
begin;
-- These invariants cover the Stripe payout flow; the in-car balance rules have their own test (e2e-driver-flow.sql).
update private.taxiya_settings set value = 'stripe' where key = 'payment_mode';
do $$
declare
  passenger uuid := gen_random_uuid();
  driver_one uuid := gen_random_uuid();
  driver_two uuid := gen_random_uuid();
  vehicle_one uuid := gen_random_uuid();
  vehicle_two uuid := gen_random_uuid();
  trip uuid := gen_random_uuid();
  driver uuid;
  vehicle uuid;
  permit uuid;
  result boolean;
begin
  if has_function_privilege('anon', 'public.accept_trip_request(uuid,uuid)', 'execute')
    or not has_function_privilege('authenticated', 'public.accept_trip_request(uuid,uuid)', 'execute')
    or has_function_privilege('authenticated', 'private.taxiya_lock_driver_suspension()', 'execute') then
    raise exception 'Unexpected acceptance/suspension lock permissions';
  end if;
  if not exists (
    select 1 from pg_trigger
    where tgrelid = 'public.driver_suspensions'::regclass
      and tgname = 'taxiya_lock_driver_suspension' and tgenabled <> 'D'
  ) then raise exception 'Suspension lock trigger missing'; end if;

  -- Create profiles through the normal auth trigger, then set the two test
  -- accounts to driver as the privileged local test runner (no live data).
  insert into auth.users (id, email, raw_user_meta_data, raw_app_meta_data)
  select id, id::text || '@qa.invalid',
    '{"role":"passenger","full_name":"QA suspension","city":"Madrid"}'::jsonb,
    '{"provider":"email","providers":["email"]}'::jsonb
  from unnest(array[passenger, driver_one, driver_two]) as users(id);
  update public.profiles set role = 'driver' where id in (driver_one, driver_two);

  -- Two valid, approved taxis; start with only the first one online.
  for driver, vehicle in
    select * from (values (driver_one, vehicle_one), (driver_two, vehicle_two)) as pair(d, v)
  loop
    insert into public.vehicles
      (id, driver_id, service_type, make, model, plate_number, permit_reference,
       service_province, verification_status, vehicle_category, passenger_capacity,
       suitcase_capacity, hand_luggage_capacity, extra_luggage_capacity)
    values (vehicle, driver, 'taxi', 'QA', 'QA', 'QA-' || left(vehicle::text, 8),
       'QA-' || left(vehicle::text, 8), 'Madrid', 'pending', 'standard', 4, 4, 4, 4);

    permit := gen_random_uuid();
    insert into public.documents
      (id, owner_id, vehicle_id, document_type, review_status, issued_on, expires_on, validity_type)
    values
      (permit, driver, vehicle, 'taxi_license', 'approved', current_date - 30, current_date + 365, 'fixed'),
      (gen_random_uuid(), driver, vehicle, 'driving_license', 'approved', current_date - 30, current_date + 365, 'fixed'),
      -- Required for eligibility since #41 (insurance, ITV, DGT driver record).
      (gen_random_uuid(), driver, vehicle, 'insurance', 'approved', current_date - 30, current_date + 365, 'fixed'),
      (gen_random_uuid(), driver, vehicle, 'itv', 'approved', current_date - 30, current_date + 365, 'fixed'),
      (gen_random_uuid(), driver, null, 'dgt_driver_record', 'approved', current_date - 30, current_date + 365, 'fixed');

    insert into public.vehicle_authorizations
      (vehicle_id, owner_id, document_id, service_type, numero_autorizacion, organismo_emisor,
       municipio, provincia, comunidad_autonoma, fecha_expedicion, fecha_caducidad, validity_type, review_status)
    values (vehicle, driver, permit, 'taxi', 'QA-' || left(vehicle::text, 8), 'QA',
       'Madrid', 'Madrid', 'Madrid', current_date - 30, current_date + 365, 'fixed', 'approved');

    update public.vehicles
      set verification_status = 'approved',
          verification_checklist = '{"local_compliance_verified":true,"official_authorization_verified":true}'::jsonb,
          is_online = (driver = driver_one), is_available = (driver = driver_one)
      where id = vehicle;
    insert into public.vehicle_locations(vehicle_id, driver_id, latitude, longitude, updated_at)
    values (vehicle, driver, 40.4168, -3.7038, now());
  end loop;

  -- A previous, expired suspension must NOT block the second driver.
  insert into public.driver_suspensions(driver_id, reason, starts_at, ends_at, created_by)
  values (driver_two, 'admin_decision', now() - interval '2 hours', now() - interval '1 hour', passenger);

  -- Create a valid trip as trusted server, without a real card/charge.
  perform set_config('request.jwt.claim.role', 'service_role', true);
  perform set_config('request.jwt.claim.sub', passenger::text, true);
  insert into public.trips(id, passenger_id, pickup_address, destination_address, service_type,
     status, pickup_province, pickup_latitude, pickup_longitude, fare_calculation_mode, vehicle_category)
  values (trip, passenger, 'QA pickup', 'QA destination', 'taxi', 'requested', 'Madrid',
     40.4168, -3.7038, 'taximeter', 'standard');
  if not exists (select 1 from public.trip_driver_offers
    where trip_id = trip and driver_id = driver_one and status = 'pending') then
    raise exception 'Test fixture: first driver did not receive an offer';
  end if;

  -- A different driver without an offer for this trip/vehicle must not trigger dispatch.
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  perform set_config('request.jwt.claim.sub', driver_two::text, true);
  if public.accept_trip_request(trip, vehicle_one) is distinct from false then
    raise exception 'Driver without own offer was able to accept';
  end if;
  if not exists (select 1 from public.trip_driver_offers
    where trip_id = trip and driver_id = driver_one and status = 'pending') then
    raise exception 'Unrelated driver changed another driver''s pending offer';
  end if;

  perform set_config('request.jwt.claim.role', 'service_role', true);
  perform set_config('request.jwt.claim.sub', passenger::text, true);
  update public.vehicles set is_online = true, is_available = true where id = vehicle_two;
  insert into public.driver_suspensions(driver_id, reason, starts_at, created_by)
    values (driver_one, 'admin_decision', now() - interval '1 second', passenger);

  -- An already-issued offer is irrevocably withdrawn when that driver tries
  -- to accept. This is a real RPC body call, not a string match.
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  perform set_config('request.jwt.claim.sub', driver_one::text, true);
  result := public.accept_trip_request(trip, vehicle_one);
  if result is distinct from false then raise exception 'Suspended driver accepted an offer'; end if;
  if not exists (select 1 from public.trips
    where id = trip and status = 'requested' and assigned_driver_id is null and assigned_vehicle_id is null) then
    raise exception 'Suspended driver modified trip assignment';
  end if;
  if not exists (select 1 from public.trip_driver_offers
    where trip_id = trip and driver_id = driver_one and status = 'superseded') then
    raise exception 'Suspended driver pending offer was not withdrawn';
  end if;
  if not exists (select 1 from public.trip_driver_offers
    where trip_id = trip and driver_id = driver_two and status = 'pending') then
    raise exception 'Passenger was not dispatched to the next eligible driver';
  end if;

  -- A normal eligible driver with an expired suspension still accepts.
  perform set_config('request.jwt.claim.sub', driver_two::text, true);
  result := public.accept_trip_request(trip, vehicle_two);
  if result is distinct from true or not exists (select 1 from public.trips
    where id = trip and status = 'accepted' and assigned_driver_id = driver_two and assigned_vehicle_id = vehicle_two) then
    raise exception 'Eligible driver could not accept reassigned offer';
  end if;
end;
$$;
rollback;

-- RPC ACL and explicitly restrictive tariff policies (PR security audit).
do $$
declare
  target record;
  function_id regprocedure;
  table_id regclass;
  priv_name text;
begin
  for target in select * from (values
    ('public.accept_trip_request(uuid, uuid)', true),
    ('public.begin_passenger_trip_cancellation(uuid, uuid)', false),
    ('public.complete_driver_trip(uuid)', true),
    ('public.confirm_passenger_boarding(uuid)', true),
    ('public.confirm_trip_completion_act(uuid)', true),
    ('public.decline_trip_offer(uuid)', true),
    ('public.get_my_trip_offers()', true),
    ('public.mark_driver_arrived(uuid, numeric)', true),
    ('public.set_vehicle_availability(uuid, boolean)', true),
    ('public.update_driver_trip_location(uuid, double precision, double precision)', true),
    ('public.update_driver_trip_status(uuid, text)', true),
    ('public.update_my_vehicle_capacity(uuid, integer, integer, integer, integer, boolean, text[], text, boolean, boolean, boolean, boolean, integer, integer, integer)', true),
    ('public.update_my_vehicle_location(uuid, double precision, double precision)', true)
  ) as required(signature, client_allowed) loop
    function_id := to_regprocedure(target.signature);
    if function_id is null then raise exception 'Missing audited RPC: %', target.signature; end if;
    if has_function_privilege('anon', function_id, 'execute')
      or has_function_privilege('authenticated', function_id, 'execute') is distinct from target.client_allowed
      or not has_function_privilege('service_role', function_id, 'execute') then
      raise exception 'Unexpected RPC grants: %', target.signature;
    end if;
  end loop;

  for target in select * from (values
    ('private', 'ride_tariff_change_log', false),
    ('public', 'ride_tariff_audit_log', true),
    ('public', 'ride_tariff_settings', true),
    ('public', 'taxi_meter_tariff_audit', true),
    ('public', 'taxi_meter_tariffs', true),
    ('public', 'taximeter_device_tariff_codes', true)
  ) as required(schema_name, table_name, server_select) loop
    table_id := to_regclass(format('%I.%I', target.schema_name, target.table_name));
    if table_id is null then raise exception 'Missing audited tariff table: %', target.table_name; end if;
    if not exists (select 1 from pg_class where oid = table_id and relrowsecurity) then
      raise exception 'RLS missing: %', target.table_name;
    end if;
    if not exists (
      select 1 from pg_policies
      where schemaname = target.schema_name and tablename = target.table_name
        and policyname = 'taxiya_deny_direct_client_access' and permissive = 'RESTRICTIVE'
        and cmd = 'ALL' and roles @> array['anon','authenticated']::name[]
        and qual = 'false' and with_check = 'false'
    ) then raise exception 'Missing deny policy: %', target.table_name; end if;
    foreach priv_name in array array['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER'] loop
      if has_table_privilege('anon', table_id, priv_name)
        or has_table_privilege('authenticated', table_id, priv_name) then
        raise exception 'Client has % on %', priv_name, target.table_name;
      end if;
    end loop;
    if has_table_privilege('service_role', table_id, 'SELECT') is distinct from target.server_select then
      raise exception 'Trusted-server SELECT grant differs from audited schema: %', target.table_name;
    end if;
  end loop;
end;
$$;

-- Test the real RPC bodies with the authenticated role and real profile fixtures.
-- No data persists; this block must only run on a disposable local Supabase.
begin;
do $$
declare passenger uuid := gen_random_uuid(); driver uuid := gen_random_uuid();
begin
  insert into auth.users(id, email, raw_user_meta_data, raw_app_meta_data)
  select id, id::text || '@qa.invalid',
    '{"role":"passenger","full_name":"QA RPC role","city":"Madrid"}'::jsonb,
    '{"provider":"email","providers":["email"]}'::jsonb
  from unnest(array[passenger,driver]) as users(id);
  update public.profiles set role='driver' where id=driver;
  perform set_config('taxiya.qa_passenger', passenger::text, true);
  perform set_config('taxiya.qa_driver', driver::text, true);
end;
$$;
set local role authenticated;
do $$
declare
  target_id uuid := gen_random_uuid();
  action text;
begin
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  perform set_config('request.jwt.claim.sub', current_setting('taxiya.qa_passenger'), true);
  -- The closed legacy function fails at the EXECUTE permission boundary.
  begin
    perform public.begin_passenger_trip_cancellation(target_id, auth.uid());
    raise exception 'Legacy cancellation RPC remained client-callable';
  exception when insufficient_privilege then null;
  end;

  -- All these driver-only operations must reject a passenger before touching
  -- a trip or vehicle, independently of whether that object exists.
  foreach action in array array[
    format('select public.accept_trip_request(%L::uuid,%L::uuid)', target_id,target_id),
    format('select public.complete_driver_trip(%L::uuid)', target_id),
    format('select public.mark_driver_arrived(%L::uuid,10::numeric)', target_id),
    format('select public.update_driver_trip_status(%L::uuid,''in_progress'')', target_id),
    format('select public.update_my_vehicle_capacity(%L::uuid,4,2,2,0,false,array[]::text[],''standard'',false,false,false,false,0,0,0)', target_id)
  ] loop
    begin
      execute action;
      raise exception 'Passenger passed driver RPC role guard: %', action;
    exception when insufficient_privilege then null;
    end;
  end loop;

  if public.decline_trip_offer(target_id) is distinct from false
    or public.set_vehicle_availability(target_id,true) is distinct from false
    or public.update_driver_trip_location(target_id,40.4168,-3.7038) is distinct from false
    or public.update_my_vehicle_location(target_id,40.4168,-3.7038) is distinct from false then
    raise exception 'Passenger passed a boolean driver RPC guard';
  end if;
  begin
    perform * from public.get_my_trip_offers();
    raise exception 'Passenger was able to poll driver offers';
  exception when raise_exception then
    if sqlerrm <> 'Driver profile required' then raise; end if;
  end;

  perform set_config('request.jwt.claim.sub', current_setting('taxiya.qa_driver'), true);
  foreach action in array array[
    format('select public.confirm_passenger_boarding(%L::uuid)', target_id),
    format('select public.confirm_trip_completion_act(%L::uuid)', target_id)
  ] loop
    begin
      execute action;
      raise exception 'Driver passed passenger RPC role guard: %', action;
    exception when insufficient_privilege then null;
    end;
  end loop;
end;
$$;
reset role;
rollback;
