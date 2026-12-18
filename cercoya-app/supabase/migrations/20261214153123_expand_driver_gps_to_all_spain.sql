-- Exported from the live Supabase project (applied directly, not previously in GitHub).
-- The passenger booking API already accepts all Spanish territories.
-- Keep driver and active-trip GPS RPCs aligned: mainland-only limits silently
-- rejected valid positions in the Balearic and Canary Islands, Ceuta and Melilla.
create or replace function public.update_driver_trip_location(
  p_trip_id uuid,
  p_latitude double precision,
  p_longitude double precision
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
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
$$;

comment on function public.update_driver_trip_location(uuid,double precision,double precision) is
  'Stores live GPS only for the authenticated assigned driver and only within the coarse bounds covering all Spanish territories.';

create or replace function public.update_my_vehicle_location(
  p_vehicle_id uuid,
  p_latitude double precision,
  p_longitude double precision
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_driver uuid := auth.uid();
  had_fresh_location boolean := false;
  location_saved boolean := false;
begin
  if current_driver is null then
    raise exception 'Authentication required';
  end if;

  if p_latitude is null or p_latitude not between 27 and 44.5
     or p_longitude is null or p_longitude not between -19 and 5.5 then
    raise exception 'GPS coordinates are outside Spanish territory bounds';
  end if;

  select exists (
    select 1
      from public.vehicle_locations l
     where l.vehicle_id = p_vehicle_id
       and l.driver_id = current_driver
       and l.updated_at >= now() - interval '120 seconds'
  ) into had_fresh_location;

  insert into public.vehicle_locations (vehicle_id, driver_id, latitude, longitude, updated_at)
  select v.id, current_driver, p_latitude, p_longitude, now()
    from public.vehicles v
    join public.profiles p on p.id = v.driver_id
   where v.id = p_vehicle_id
     and v.driver_id = current_driver
     and p.role = 'driver'
     and v.verification_status = 'approved'
     and v.is_online = true
  on conflict (vehicle_id) do update
    set driver_id = excluded.driver_id,
        latitude = excluded.latitude,
        longitude = excluded.longitude,
        updated_at = now();

  location_saved := found;
  if location_saved and not had_fresh_location then
    perform public.dispatch_waiting_trips();
  end if;
  return location_saved;
end;
$$;

comment on function public.update_my_vehicle_location(uuid,double precision,double precision) is
  'Stores live GPS only for the authenticated owner of an approved online driver vehicle and within coarse bounds covering all Spanish territories.';
