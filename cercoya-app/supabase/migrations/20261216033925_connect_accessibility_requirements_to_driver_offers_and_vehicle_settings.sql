-- Exported from the live Supabase project (applied directly, not previously in GitHub).
drop function if exists public.get_my_trip_offers();
create function public.get_my_trip_offers()
returns table(
 offer_id uuid, trip_id uuid, vehicle_id uuid, expires_at timestamptz, service_type text,
 pickup_address text, destination_address text, pickup_province text, requested_at timestamptz,
 passenger_count integer, suitcase_count integer, hand_luggage_count integer, extra_luggage_count integer,
 has_pet boolean, child_seat_type text, special_requirements text, vehicle_category text,
 requires_wheelchair_access boolean, requires_foldable_wheelchair_storage boolean,
 requires_child_stroller boolean, requires_bicycle_transport boolean, requires_sports_equipment_transport boolean
)
language plpgsql security definer set search_path=''
as $function$
declare current_driver uuid := auth.uid(); waiting_trip record;
begin
 if current_driver is null then raise exception 'Authentication required'; end if;
 if not exists(select 1 from public.profiles p where p.id=current_driver and p.role='driver') then raise exception 'Driver profile required'; end if;
 for waiting_trip in
   select t.id from public.trips t
   where t.status='requested' and t.assigned_driver_id is null and t.assigned_vehicle_id is null
   and exists(select 1 from public.vehicles v where v.driver_id=current_driver
     and v.verification_status='approved' and v.is_online=true and v.is_available=true
     and v.service_type=t.service_type and lower(btrim(v.service_province))=lower(btrim(t.pickup_province))
     and private.vehicle_has_current_authorization(v.id) and private.vehicle_matches_trip(v,t))
   order by t.requested_at asc limit 50
 loop perform public.dispatch_next_trip_offer(waiting_trip.id); end loop;
 return query
 select o.id,t.id,o.vehicle_id,o.expires_at,t.service_type,t.pickup_address,t.destination_address,
        t.pickup_province,t.requested_at,t.passenger_count,t.suitcase_count,t.hand_luggage_count,
        t.extra_luggage_count,t.has_pet,t.child_seat_type,t.special_requirements,t.vehicle_category,
        t.requires_wheelchair_access,t.requires_foldable_wheelchair_storage,t.requires_child_stroller,
        t.requires_bicycle_transport,t.requires_sports_equipment_transport
 from public.trip_driver_offers o join public.trips t on t.id=o.trip_id
 join public.vehicles v on v.id=o.vehicle_id
 join public.vehicle_locations l on l.vehicle_id=v.id and l.driver_id=current_driver
 where o.driver_id=current_driver and o.status='pending' and o.expires_at>now()
 and t.status='requested' and t.assigned_driver_id is null and t.assigned_vehicle_id is null
 and v.driver_id=current_driver and v.verification_status='approved' and v.is_online=true and v.is_available=true
 and v.service_type=t.service_type and private.vehicle_matches_trip(v,t)
 and private.vehicle_has_current_authorization(v.id)
 and lower(btrim(v.service_province))=lower(btrim(t.pickup_province))
 and l.updated_at>=now()-interval '120 seconds' order by o.offered_at asc;
end;
$function$;
revoke all on function public.get_my_trip_offers() from public, anon;
grant execute on function public.get_my_trip_offers() to authenticated;

drop function if exists public.update_my_vehicle_capacity(uuid,integer,integer,integer,integer,boolean,text[],text);
create function public.update_my_vehicle_capacity(
 p_vehicle_id uuid,p_passenger_capacity integer,p_suitcase_capacity integer,p_hand_luggage_capacity integer,
 p_extra_luggage_capacity integer,p_accepts_pets boolean,p_child_seat_types text[],p_vehicle_category text,
 p_wheelchair_accessible boolean,p_wheelchair_ramp_or_lift boolean,p_wheelchair_securement_space boolean,
 p_foldable_wheelchair_storage boolean,p_child_stroller_capacity integer,p_bicycle_capacity integer,
 p_sports_equipment_capacity integer
) returns boolean language plpgsql security definer set search_path=''
as $function$
declare current_driver uuid := auth.uid();
begin
 if current_driver is null then raise exception 'Authentication required'; end if;
 if p_vehicle_category is null or p_vehicle_category not in ('standard','estate','minivan','premium','wheelchair_accessible')
   or p_passenger_capacity is null or p_passenger_capacity not between 1 and 8
   or p_suitcase_capacity is null or p_suitcase_capacity not between 0 and 12
   or p_hand_luggage_capacity is null or p_hand_luggage_capacity not between 0 and 12
   or p_extra_luggage_capacity is null or p_extra_luggage_capacity not between 0 and 12
   or p_accepts_pets is null or p_child_seat_types is null
   or not (p_child_seat_types <@ array['infant','child','booster']::text[])
   or p_wheelchair_accessible is null or p_wheelchair_ramp_or_lift is null
   or p_wheelchair_securement_space is null or p_foldable_wheelchair_storage is null
   or p_child_stroller_capacity is null or p_child_stroller_capacity not between 0 and 4
   or p_bicycle_capacity is null or p_bicycle_capacity not between 0 and 6
   or p_sports_equipment_capacity is null or p_sports_equipment_capacity not between 0 and 8
   or (p_wheelchair_ramp_or_lift and not p_wheelchair_accessible)
   or (p_wheelchair_securement_space and not p_wheelchair_accessible)
   or (p_vehicle_category='wheelchair_accessible' and not (p_wheelchair_accessible and p_wheelchair_ramp_or_lift and p_wheelchair_securement_space))
   or (p_vehicle_category='minivan' and p_passenger_capacity < 6)
 then raise exception 'Provide a valid vehicle category, capacity and equipment'; end if;
 update public.vehicles set vehicle_category=p_vehicle_category,
   passenger_capacity=p_passenger_capacity,suitcase_capacity=p_suitcase_capacity,
   hand_luggage_capacity=p_hand_luggage_capacity,extra_luggage_capacity=p_extra_luggage_capacity,
   accepts_pets=p_accepts_pets,child_seat_types=p_child_seat_types,
   wheelchair_accessible=p_wheelchair_accessible,wheelchair_ramp_or_lift=p_wheelchair_ramp_or_lift,
   wheelchair_securement_space=p_wheelchair_securement_space,
   foldable_wheelchair_storage=p_foldable_wheelchair_storage,
   child_stroller_capacity=p_child_stroller_capacity,bicycle_capacity=p_bicycle_capacity,
   sports_equipment_capacity=p_sports_equipment_capacity,updated_at=now()
 where id=p_vehicle_id and driver_id=current_driver and is_online=false and is_available=false;
 if not found then raise exception 'Vehicle must belong to you and be offline before editing'; end if;
 return true;
end; $function$;
revoke all on function public.update_my_vehicle_capacity(uuid,integer,integer,integer,integer,boolean,text[],text,boolean,boolean,boolean,boolean,integer,integer,integer) from public,anon;
grant execute on function public.update_my_vehicle_capacity(uuid,integer,integer,integer,integer,boolean,text[],text,boolean,boolean,boolean,boolean,integer,integer,integer) to authenticated;
