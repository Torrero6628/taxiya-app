-- Clean local Supabase only; run after the integrated migration chain.
-- Run: supabase db query --local -f tests/sql/document-eligibility-integration.sql
begin;
do $$
declare
  driver uuid := gen_random_uuid();
  v1 uuid := gen_random_uuid();
  v2 uuid := gen_random_uuid();
  v uuid;
  permit uuid;
  today date := private.madrid_today();
begin
  insert into auth.users (id,email,raw_user_meta_data,raw_app_meta_data)
  values(driver,driver::text || '@qa.invalid',
    '{"role":"passenger","full_name":"QA documents","city":"Madrid"}'::jsonb,
    '{"provider":"email","providers":["email"]}'::jsonb);
  update public.profiles set role='driver' where id=driver;

  foreach v in array array[v1,v2] loop
    insert into public.vehicles
      (id,driver_id,service_type,make,model,plate_number,permit_reference,
       service_province,verification_status,vehicle_category,passenger_capacity,
       suitcase_capacity,hand_luggage_capacity,extra_luggage_capacity)
    values(v,driver,'taxi','QA','QA','QA-'||left(v::text,8),'QA-'||left(v::text,8),
       'Madrid','pending','standard',4,4,4,4);
    permit := gen_random_uuid();
    insert into public.documents
       (id,owner_id,vehicle_id,document_type,review_status,issued_on,expires_on,validity_type)
    values
      (permit,driver,v,'taxi_license','approved',today-30,today+365,'fixed'),
      (gen_random_uuid(),driver,v,'driving_license','approved',today-30,today+365,'fixed'),
      (gen_random_uuid(),driver,v,'itv','approved',today-30,today,'fixed'),
      (gen_random_uuid(),driver,v,'dgt_driver_record','approved',today-30,today+365,'fixed');
    insert into public.vehicle_authorizations
      (vehicle_id,owner_id,document_id,service_type,numero_autorizacion,organismo_emisor,
       municipio,provincia,comunidad_autonoma,fecha_expedicion,fecha_caducidad,validity_type,review_status)
    values(v,driver,permit,'taxi','QA-'||left(v::text,8),'QA','Madrid','Madrid','Madrid',today-30,today+365,'fixed','approved');
  end loop;

  insert into public.documents(id,owner_id,vehicle_id,document_type,review_status,issued_on,expires_on,validity_type)
  values(gen_random_uuid(),driver,v1,'insurance','approved',today-30,today+365,'fixed'),
        (gen_random_uuid(),driver,v2,'insurance','approved',today-30,today-1,'fixed');
  if not private.vehicle_has_current_authorization(v1) then
    raise exception 'Current documents, including ITV valid through today, must be accepted';
  end if;
  if private.vehicle_has_current_authorization(v2) then
    raise exception 'Insurance for vehicle 1 must not satisfy vehicle 2';
  end if;
  update public.documents set expires_on=today where vehicle_id=v2 and document_type='insurance';
  if not private.vehicle_has_current_authorization(v2) then
    raise exception 'Current replacement insurance must restore eligibility';
  end if;
  update public.documents set expires_on=today-1 where vehicle_id=v2 and document_type='itv';
  if private.vehicle_has_current_authorization(v2) or not private.vehicle_has_current_authorization(v1) then
    raise exception 'Expired ITV must affect only its own vehicle';
  end if;
  update public.documents set expires_on=today+1 where vehicle_id=v2 and document_type='itv';
  update public.documents set expires_on=today-1 where vehicle_id=v2 and document_type='dgt_driver_record';
  if private.vehicle_has_current_authorization(v2) then
    raise exception 'Expired DGT record must prevent eligibility';
  end if;
  if position('private.vehicle_has_current_authorization(v.id)' in pg_get_functiondef('public.accept_trip_request(uuid,uuid)'::regprocedure))=0 then
    raise exception 'Acceptance must use common current-document eligibility';
  end if;
  if has_function_privilege('authenticated','private.vehicle_has_current_required_documents(uuid)','execute')
     or has_function_privilege('anon','private.vehicle_has_current_authorization(uuid)','execute') then
    raise exception 'Private eligibility predicates must not be callable by clients';
  end if;
end $$;
rollback;
