create or replace function public.get_my_trip_offers()
returns table(
  offer_id uuid,
  trip_id uuid,
  vehicle_id uuid,
  expires_at timestamptz,
  service_type text,
  pickup_address text,
  destination_address text,
  pickup_province text,
  requested_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $function$
declare
  current_driver uuid := auth.uid();
  waiting_trip record;
begin
  if current_driver is null then
    raise exception 'Authentication required';
  end if;

  if not exists (
    select 1 from public.profiles p
     where p.id = current_driver and p.role = 'driver'
  ) then
    raise exception 'Driver profile required';
  end if;

  -- Driver polling also advances dispatch: expire timed-out offers and
  -- offer waiting requests to the next eligible driver. This recovers
  -- requests when a driver ignores an offer or was offline at booking time.
  for waiting_trip in
    select t.id
      from public.trips t
     where t.status = 'requested'
       and t.assigned_driver_id is null
       and t.assigned_vehicle_id is null
       and exists (
         select 1
           from public.vehicles v
          where v.driver_id = current_driver
            and v.verification_status = 'approved'
            and v.is_online = true
            and v.is_available = true
            and v.service_type = t.service_type
            and lower(btrim(v.service_province)) = lower(btrim(t.pickup_province))
            and private.vehicle_has_current_authorization(v.id)
       )
     order by t.requested_at asc
     limit 50
  loop
    perform public.dispatch_next_trip_offer(waiting_trip.id);
  end loop;

  return query
    select o.id, t.id, o.vehicle_id, o.expires_at,
           t.service_type, t.pickup_address, t.destination_address,
           t.pickup_province, t.requested_at
      from public.trip_driver_offers o
      join public.trips t on t.id = o.trip_id
      join public.vehicles v on v.id = o.vehicle_id
      join public.vehicle_locations l
        on l.vehicle_id = v.id
       and l.driver_id = current_driver
     where o.driver_id = current_driver
       and o.status = 'pending'
       and o.expires_at > now()
       and t.status = 'requested'
       and t.assigned_driver_id is null
       and t.assigned_vehicle_id is null
       and v.driver_id = current_driver
       and v.verification_status = 'approved'
       and v.is_online = true
       and v.is_available = true
       and v.service_type = t.service_type
       and exists (
         select 1
           from public.vehicle_authorizations a
           join public.documents d on d.id = a.document_id
          where a.vehicle_id = v.id
            and a.owner_id = v.driver_id
            and a.service_type = v.service_type
            and a.review_status = 'approved'
            and (a.fecha_caducidad is null or a.fecha_caducidad >= current_date)
            and d.review_status = 'approved'
            and d.document_type = case v.service_type
              when 'taxi' then 'taxi_license'
              when 'vtc' then 'vtc_authorization'
              else ''
            end
       )
       and lower(btrim(v.service_province)) = lower(btrim(t.pickup_province))
       and l.updated_at >= now() - interval '120 seconds'
     order by o.offered_at asc;
end;
$function$;

revoke all on function public.get_my_trip_offers() from public, anon;
grant execute on function public.get_my_trip_offers() to authenticated;

comment on function public.get_my_trip_offers() is
  'Returns the authenticated driver current offers and advances pending dispatch during polling, expiring timed-out offers and trying the next eligible driver.';
