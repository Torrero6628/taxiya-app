-- Clean-room database integration assertions.
-- Executed after replaying every committed migration into a fresh local Supabase.

do $$
declare
  missing_table text;
  unsafe_table text;
  bad_function text;
  commission_default text;
  completion_function text;
  fee_constraint text;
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
    raise exception 'Validated 5 percent payment split constraint is missing';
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
    select 1 from pg_constraint
    where conrelid = 'public.vehicles'::regclass
      and conname = 'vehicles_local_compliance_required_check'
      and convalidated
  ) then
    raise exception 'Vehicle approval must require recorded local compliance verification';
  end if;

  if to_regclass('public.vehicle_authorizations') is null then
    raise exception 'Structured Spanish-language vehicle authorization table is missing';
  end if;

  if not (select relrowsecurity from pg_class where oid = 'public.vehicle_authorizations'::regclass) then
    raise exception 'Vehicle authorizations must have RLS enabled';
  end if;

  if has_table_privilege('anon', 'public.vehicle_authorizations', 'select')
     or has_table_privilege('authenticated', 'public.vehicle_authorizations', 'select')
     or has_table_privilege('anon', 'public.vehicle_authorizations', 'insert')
     or has_table_privilege('authenticated', 'public.vehicle_authorizations', 'insert') then
    raise exception 'Vehicle authorization records must not be directly accessible to client roles';
  end if;

  if not has_table_privilege('service_role', 'public.vehicle_authorizations', 'insert')
     or not has_table_privilege('service_role', 'public.vehicle_authorizations', 'update') then
    raise exception 'Trusted server-side service role must manage vehicle authorization records';
  end if;

  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'vehicle_authorizations'
      and column_name = 'numero_autorizacion'
  ) or not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'vehicle_authorizations'
      and column_name = 'organismo_emisor'
  ) or not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'vehicle_authorizations'
      and column_name = 'comunidad_autonoma'
  ) or not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'vehicle_authorizations'
      and column_name = 'fecha_expedicion'
  ) then
    raise exception 'Required Spanish authorization fields are incomplete';
  end if;

  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.vehicles'::regclass
      and conname = 'vehicles_local_compliance_required_check'
      and convalidated
      and pg_get_constraintdef(oid) like '%local_compliance_verified%'
  ) then
    raise exception 'Vehicle approval must require official authorization verification';
  end if;

  if to_regclass('public.vehicle_registry_checks') is null then
    raise exception 'Private vehicle registry audit table is missing';
  end if;

  if not (select relrowsecurity from pg_class where oid = 'public.vehicle_registry_checks'::regclass) then
    raise exception 'Vehicle registry audit table must have RLS enabled';
  end if;

  if has_table_privilege('anon', 'public.vehicle_registry_checks', 'select')
     or has_table_privilege('authenticated', 'public.vehicle_registry_checks', 'select')
     or has_table_privilege('anon', 'public.vehicle_registry_checks', 'insert')
     or has_table_privilege('authenticated', 'public.vehicle_registry_checks', 'insert') then
    raise exception 'Vehicle registry audit table must not be directly accessible to client roles';
  end if;

  if not has_column_privilege('service_role', 'public.vehicle_registry_checks', 'vehicle_data', 'insert') then
    raise exception 'Trusted server-side service role must be able to write registry audit records';
  end if;

  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'vehicles'
      and column_name = 'dgt_verification_status'
  ) or not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'vehicles'
      and column_name = 'transport_authorization_status'
  ) or not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'vehicles'
      and column_name = 'transport_authorization_type'
  ) then
    raise exception 'Separate DGT identity and TAXI/VTC authorization statuses are required';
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

  if commission_default is null or commission_default !~ '500' then
    raise exception 'trip_payments commission_bps default is not 500: %', commission_default;
  end if;

  select pg_get_constraintdef(oid) into fee_constraint
  from pg_constraint
  where conrelid = 'public.trip_payments'::regclass
    and conname = 'trip_payments_fee_split_check'
    and convalidated;

  if fee_constraint is null or fee_constraint !~ '500' then
    raise exception 'Payment ledger constraint does not permit the approved 5 percent commission';
  end if;

  select pg_get_functiondef('public.complete_driver_trip(uuid)'::regprocedure)
    into completion_function;

  if completion_function is null
     or position('500' in completion_function) = 0
     or position('commission_bps <> 500' in completion_function) = 0 then
    raise exception 'Trip completion must calculate and enforce the approved 5 percent commission';
  end if;

  if not exists (
    select 1 from pg_proc
    where oid = to_regprocedure('public.update_my_vehicle_location(uuid,double precision,double precision)')
  ) then
    raise exception 'Driver GPS update RPC is missing';
  end if;

  if position('p_latitude < 27' in pg_get_functiondef('public.update_driver_trip_location(uuid,double precision,double precision)'::regprocedure)) = 0
     or position('p_latitude > 44.5' in pg_get_functiondef('public.update_driver_trip_location(uuid,double precision,double precision)'::regprocedure)) = 0
     or position('p_longitude < -19' in pg_get_functiondef('public.update_driver_trip_location(uuid,double precision,double precision)'::regprocedure)) = 0
     or position('p_longitude > 5.5' in pg_get_functiondef('public.update_driver_trip_location(uuid,double precision,double precision)'::regprocedure)) = 0 then
    raise exception 'Trip GPS RPC still excludes Spanish islands or enclaves';
  end if;

  if position('not between 27 and 44.5' in pg_get_functiondef('public.update_my_vehicle_location(uuid,double precision,double precision)'::regprocedure)) = 0
     or position('not between -19 and 5.5' in pg_get_functiondef('public.update_my_vehicle_location(uuid,double precision,double precision)'::regprocedure)) = 0 then
    raise exception 'Vehicle GPS RPC still excludes Spanish islands or enclaves';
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

  if not exists (
    select 1 from pg_trigger
    where tgrelid = 'public.vehicles'::regclass
      and tgname = 'require_current_authorization_before_vehicle_approval'
      and not tgisinternal
  ) then
    raise exception 'Database trigger must prevent vehicle approval without a current official permit';
  end if;

  if to_regprocedure('private.vehicle_has_current_authorization(uuid)') is null then
    raise exception 'Private current Taxi/VTC authorization checker is missing';
  end if;

  if has_function_privilege('anon', 'private.vehicle_has_current_authorization(uuid)', 'execute')
     or has_function_privilege('authenticated', 'private.vehicle_has_current_authorization(uuid)', 'execute') then
    raise exception 'Private authorization checker must not be executable by client roles';
  end if;

  if (
       position('vehicle_authorizations' in pg_get_functiondef('public.accept_trip_request(uuid,uuid)'::regprocedure)) = 0
       or position('review_status = ''approved''' in pg_get_functiondef('public.accept_trip_request(uuid,uuid)'::regprocedure)) = 0
       or position('fecha_caducidad' in pg_get_functiondef('public.accept_trip_request(uuid,uuid)'::regprocedure)) = 0
     )
     or (
       position('vehicle_authorizations' in pg_get_functiondef('public.dispatch_next_trip_offer(uuid)'::regprocedure)) = 0
       or position('review_status = ''approved''' in pg_get_functiondef('public.dispatch_next_trip_offer(uuid)'::regprocedure)) = 0
       or position('fecha_caducidad' in pg_get_functiondef('public.dispatch_next_trip_offer(uuid)'::regprocedure)) = 0
     )
     or (
       position('vehicle_authorizations' in pg_get_functiondef('public.get_my_trip_offers()'::regprocedure)) = 0
       or position('review_status = ''approved''' in pg_get_functiondef('public.get_my_trip_offers()'::regprocedure)) = 0
       or position('fecha_caducidad' in pg_get_functiondef('public.get_my_trip_offers()'::regprocedure)) = 0
     )
     or position('private.vehicle_has_current_authorization' in pg_get_functiondef('public.set_vehicle_availability(uuid,boolean)'::regprocedure)) = 0
     or position('private.vehicle_has_current_authorization' in pg_get_functiondef('public.update_my_vehicle_location(uuid,double precision,double precision)'::regprocedure)) = 0 then
    raise exception 'Driver availability, dispatch, offer listing and GPS must enforce current verified Taxi/VTC authorization';
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'vehicle_registry_checks'
      and policyname = 'TAXIYA deny client registry checks'
      and qual = 'false'
      and with_check = 'false'
  ) then
    raise exception 'Government registry audit table must explicitly deny client roles';
  end if;

end;
$$;
