-- Keep the driver's online switch and dispatch availability in sync.
-- Only verified vehicles owned by the authenticated driver may be enabled.
create or replace function public.set_vehicle_availability(
  p_vehicle_id uuid,
  p_is_available boolean
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  changed boolean;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  update public.vehicles
     set is_online = p_is_available,
         is_available = p_is_available,
         updated_at = now()
   where id = p_vehicle_id
     and driver_id = auth.uid()
     and verification_status = 'approved'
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
  return changed;
end;
$$;

revoke all on function public.set_vehicle_availability(uuid, boolean) from public, anon;
grant execute on function public.set_vehicle_availability(uuid, boolean) to authenticated;
