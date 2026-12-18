-- TAXIYA: a driver can have only one vehicle online at a time (owner decision, issue #42).
-- Turning one vehicle on turns the driver's other vehicles off, removes their GPS
-- positions and supersedes any pending offer made to them. Builds on the
-- 20261217200000 version of set_vehicle_availability (driver role check kept).

CREATE OR REPLACE FUNCTION public.set_vehicle_availability(p_vehicle_id uuid, p_is_available boolean)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  changed boolean;
  released_trip uuid;
  released_trips uuid[] := '{}';
begin
  if auth.uid() is not null and not exists (
    select 1 from public.profiles p where p.id=auth.uid() and p.role='driver'
  ) then
    return false;
  end if;
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  -- Serialize this driver's availability changes (same lock as accept_trip_request).
  perform 1 from public.profiles p where p.id = auth.uid() for update;

  if p_is_available then
    -- Check eligibility first; switch the other vehicles off before this one goes
    -- online so the vehicles_one_online_per_driver index is never violated.
    if not exists (
      select 1 from public.vehicles v
       where v.id = p_vehicle_id
         and v.driver_id = auth.uid()
         and v.verification_status = 'approved'
         and private.vehicle_has_current_authorization(v.id)
    ) or exists (
      select 1
        from public.trips active_trip
       where active_trip.assigned_driver_id = auth.uid()
         and active_trip.status in ('accepted', 'driver_arriving', 'in_progress')
    ) then
      return false;
    end if;

    -- Release any pending offer made to another vehicle of this driver and pass
    -- that trip on to the next driver once this change is done.
    with released as (
      update public.trip_driver_offers o
         set status = 'superseded', responded_at = now()
       where o.driver_id = auth.uid()
         and o.vehicle_id <> p_vehicle_id
         and o.status = 'pending'
      returning o.trip_id
    )
    select coalesce(array_agg(trip_id), '{}') into released_trips from released;

    update public.vehicles v
       set is_available = false,
           is_online = false,
           updated_at = now()
     where v.driver_id = auth.uid()
       and v.id <> p_vehicle_id
       and (v.is_online or v.is_available);

    delete from public.vehicle_locations l
     where l.driver_id = auth.uid()
       and l.vehicle_id <> p_vehicle_id;
  end if;

  update public.vehicles v
     set is_available = p_is_available,
         is_online = p_is_available,
         updated_at = now()
   where v.id = p_vehicle_id
     and v.driver_id = auth.uid()
     and v.verification_status = 'approved'
     and (not p_is_available or private.vehicle_has_current_authorization(v.id));

  changed := found;

  if changed and not p_is_available then
    delete from public.vehicle_locations
     where vehicle_id = p_vehicle_id
       and driver_id = auth.uid();
  end if;

  foreach released_trip in array released_trips loop
    perform public.dispatch_next_trip_offer(released_trip);
  end loop;

  return changed;
end;
$function$;

revoke all on function public.set_vehicle_availability(uuid, boolean) from public, anon, authenticated, service_role;
grant execute on function public.set_vehicle_availability(uuid, boolean) to authenticated, service_role;

-- One-time cleanup: if a driver already has several vehicles online, keep the most
-- recently updated one online and switch the rest off.
with ranked as (
  select v.id,
         row_number() over (partition by v.driver_id order by v.updated_at desc nulls last, v.id) as rn
    from public.vehicles v
   where v.is_online
)
update public.vehicles v
   set is_online = false, is_available = false, updated_at = now()
  from ranked r
 where v.id = r.id and r.rn > 1;

delete from public.vehicle_locations l
 using public.vehicles v
 where v.id = l.vehicle_id and not v.is_online;

-- Database-level guarantee: at most one online vehicle per driver.
create unique index if not exists vehicles_one_online_per_driver
  on public.vehicles (driver_id)
  where is_online;
