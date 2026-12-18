-- Exported from the live Supabase project (applied directly, not previously in GitHub).
drop function if exists public.get_my_trip_offers();

create function public.get_my_trip_offers()
returns table(
  offer_id uuid,
  trip_id uuid,
  vehicle_id uuid,
  expires_at timestamptz,
  scheduled_pickup_at timestamptz,
  service_type text,
  pickup_address text,
  destination_address text,
  pickup_province text,
  requested_at timestamptz,
  passenger_count integer,
  suitcase_count integer,
  hand_luggage_count integer,
  extra_luggage_count integer,
  has_pet boolean,
  child_seat_type text,
  special_requirements text,
  vehicle_category text,
  requires_wheelchair_access boolean,
  requires_foldable_wheelchair_storage boolean,
  requires_child_stroller boolean,
  requires_bicycle_transport boolean,
  requires_sports_equipment_transport boolean
)
language plpgsql
security definer
set search_path to ''
as $function$
declare
  current_driver uuid := auth.uid();
  waiting_trip record;
begin
  if current_driver is null then raise exception 'Authentication required'; end if;
  if not exists(select 1 from public.profiles p where p.id=current_driver and p.role='driver') then
    raise exception 'Driver profile required';
  end if;

  for waiting_trip in
    select t.id
    from public.trips t
    where t.status='requested'
      and t.assigned_driver_id is null
      and t.assigned_vehicle_id is null
      and exists(
        select 1 from public.vehicles v
        where v.driver_id=current_driver
          and v.verification_status='approved'
          and v.is_online=true
          and v.is_available=true
          and v.service_type=t.service_type
          and lower(btrim(v.service_province))=lower(btrim(t.pickup_province))
          and private.vehicle_has_current_authorization(v.id)
          and private.vehicle_matches_trip(v,t)
      )
    order by t.requested_at asc
    limit 50
  loop
    perform public.dispatch_next_trip_offer(waiting_trip.id);
  end loop;

  return query
  select
    o.id,
    t.id,
    o.vehicle_id,
    o.expires_at,
    t.scheduled_pickup_at,
    t.service_type,
    t.pickup_address,
    t.destination_address,
    t.pickup_province,
    t.requested_at,
    t.passenger_count,
    t.suitcase_count,
    t.hand_luggage_count,
    t.extra_luggage_count,
    t.has_pet,
    t.child_seat_type,
    t.special_requirements,
    t.vehicle_category,
    t.requires_wheelchair_access,
    t.requires_foldable_wheelchair_storage,
    t.requires_child_stroller,
    t.requires_bicycle_transport,
    t.requires_sports_equipment_transport
  from public.trip_driver_offers o
  join public.trips t on t.id=o.trip_id
  join public.vehicles v on v.id=o.vehicle_id
  join public.vehicle_locations l on l.vehicle_id=v.id and l.driver_id=current_driver
  where o.driver_id=current_driver
    and o.status='pending'
    and o.expires_at>now()
    and t.status='requested'
    and t.assigned_driver_id is null
    and t.assigned_vehicle_id is null
    and v.driver_id=current_driver
    and v.verification_status='approved'
    and v.is_online=true
    and v.is_available=true
    and v.service_type=t.service_type
    and private.vehicle_matches_trip(v,t)
    and private.vehicle_has_current_authorization(v.id)
    and lower(btrim(v.service_province))=lower(btrim(t.pickup_province))
    and l.updated_at>=now()-interval '120 seconds'
  order by o.offered_at asc;
end;
$function$;

revoke all on function public.get_my_trip_offers() from public, anon;
grant execute on function public.get_my_trip_offers() to authenticated, service_role;
