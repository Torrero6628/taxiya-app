-- Persist the complete driver permit declaration captured during TAXIYA registration.
alter table public.vehicles
  add column if not exists permit_holder_name text,
  add column if not exists permit_issuing_authority text,
  add column if not exists permit_valid_until date;

create or replace function public.handle_new_taxiya_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  user_role text;
  vehicle_service text;
  vehicle_make text;
  vehicle_model text;
  vehicle_plate text;
  vehicle_province text;
  vehicle_permit text;
  permit_holder text;
  permit_authority text;
  permit_expiry date;
begin
  user_role := case
    when new.raw_user_meta_data ->> 'role' = 'driver' then 'driver'
    else 'passenger'
  end;

  insert into public.profiles (id, role, full_name, phone, city)
  values (
    new.id,
    user_role,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''), 'Usuario'),
    nullif(trim(new.raw_user_meta_data ->> 'phone'), ''),
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'city'), ''), 'España')
  )
  on conflict (id) do nothing;

  if user_role = 'driver' then
    vehicle_service := new.raw_user_meta_data ->> 'service_type';
    vehicle_make := nullif(trim(new.raw_user_meta_data ->> 'vehicle_make'), '');
    vehicle_model := nullif(trim(new.raw_user_meta_data ->> 'vehicle_model'), '');
    vehicle_plate := nullif(upper(trim(new.raw_user_meta_data ->> 'plate_number')), '');
    vehicle_province := nullif(trim(new.raw_user_meta_data ->> 'service_province'), '');
    vehicle_permit := nullif(trim(new.raw_user_meta_data ->> 'permit_reference'), '');
    permit_holder := nullif(trim(new.raw_user_meta_data ->> 'permit_holder_name'), '');
    permit_authority := nullif(trim(new.raw_user_meta_data ->> 'permit_issuing_authority'), '');
    permit_expiry := nullif(trim(new.raw_user_meta_data ->> 'permit_valid_until'), '')::date;

    if vehicle_service is null
       or vehicle_service not in ('taxi', 'vtc')
       or vehicle_make is null
       or vehicle_model is null
       or vehicle_plate is null
       or vehicle_permit is null
       or vehicle_province is null
       or permit_holder is null
       or permit_authority is null
       or permit_expiry is null then
      raise exception 'Driver registration requires service type, vehicle details and complete permit details';
    end if;

    insert into public.vehicles (
      driver_id, service_type, make, model, plate_number,
      permit_reference, service_province, permit_holder_name,
      permit_issuing_authority, permit_valid_until,
      verification_status, is_available
    )
    values (
      new.id, vehicle_service, vehicle_make, vehicle_model, vehicle_plate,
      vehicle_permit, vehicle_province, permit_holder,
      permit_authority, permit_expiry, 'pending', false
    );
  end if;

  return new;
end;
$$;

comment on column public.vehicles.permit_holder_name is
  'Declared holder of the taxi/VTC operating permit; pending administrative verification.';
comment on column public.vehicles.permit_issuing_authority is
  'Authority that issued the taxi/VTC operating permit; pending administrative verification.';
comment on column public.vehicles.permit_valid_until is
  'Declared permit expiry date; pending administrative verification.';
