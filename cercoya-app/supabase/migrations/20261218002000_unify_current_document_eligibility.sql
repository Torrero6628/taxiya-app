-- TAXIYA-APP integrated eligibility guard; requires PRs #24, #27, #40.
-- Keep the latest live permit/driver licence validation and suspension/offer locks.
-- Date is the last valid Madrid calendar day, as defined in #40.
-- Vehicle-specific insurance and ITV must not be satisfied by an unassigned document.
create or replace function private.vehicle_has_current_required_documents(p_vehicle_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.vehicles v where v.id = p_vehicle_id)
     and not exists (
       select 1 from unnest(array['insurance', 'itv', 'dgt_driver_record']) as required(document_type)
        where not exists (
          select 1 from public.vehicles v
            join public.documents d on d.owner_id = v.driver_id and (d.vehicle_id = v.id or (d.vehicle_id is null and required.document_type = 'dgt_driver_record'))
           where v.id = p_vehicle_id
             and d.document_type = required.document_type
             and d.review_status = 'approved'
             and d.validity_type = 'fixed'
             and d.expires_on >= private.madrid_today()
        )
     );
$$;
revoke all on function private.vehicle_has_current_required_documents(uuid) from public, anon, authenticated;

create or replace function private.vehicle_has_current_authorization(p_vehicle_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select exists (
    select 1
      from public.vehicles v
      join public.vehicle_authorizations a
        on a.vehicle_id = v.id
       and a.owner_id = v.driver_id
       and a.service_type = v.service_type
       and a.review_status = 'approved'
       and (
         (a.validity_type = 'fixed' and a.fecha_caducidad >= private.madrid_today())
         or a.validity_type = 'indefinite'
       )
      join public.documents permit_doc
        on permit_doc.id = a.document_id
       and permit_doc.owner_id = v.driver_id
       and permit_doc.vehicle_id = v.id
       and permit_doc.review_status = 'approved'
       and permit_doc.document_type = case v.service_type
         when 'taxi' then 'taxi_license'
         when 'vtc' then 'vtc_authorization'
         else ''
       end
       and (
         (permit_doc.validity_type = 'fixed' and permit_doc.expires_on >= private.madrid_today())
         or permit_doc.validity_type = 'indefinite'
       )
      join public.documents driving_doc
        on driving_doc.owner_id = v.driver_id
       and driving_doc.vehicle_id = v.id
       and driving_doc.document_type = 'driving_license'
       and driving_doc.review_status = 'approved'
       and driving_doc.validity_type = 'fixed'
       and driving_doc.expires_on >= private.madrid_today()
     where v.id = p_vehicle_id
       and v.is_active = true
       and private.vehicle_has_current_required_documents(v.id)
  );
$function$;
revoke all on function private.vehicle_has_current_authorization(uuid) from public, anon, authenticated, service_role;

-- Preserve #27's suspension lock and acceptance transaction; use the common predicate.
CREATE OR REPLACE FUNCTION public.accept_trip_request(p_trip_id uuid, p_vehicle_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare current_driver uuid:=auth.uid(); selected_vehicle public.vehicles%rowtype; selected_trip public.trips%rowtype;
 selected_offer public.trip_driver_offers%rowtype; vehicle_latitude double precision; vehicle_longitude double precision; distance_meters double precision;
begin
 if current_driver is null then raise exception 'Authentication required'; end if;
 -- Guards from 20261217200000 (#28), kept when this function was redefined.
 if not exists (select 1 from public.profiles p where p.id=current_driver and p.role='driver') then
   raise exception 'Driver profile required' using errcode='42501';
 end if;
 -- An unrelated caller must not lock or dispatch another passenger's trip.
 if not exists (select 1 from public.trip_driver_offers o
   where o.trip_id=p_trip_id and o.driver_id=current_driver and o.vehicle_id=p_vehicle_id) then
   return false;
 end if;
 select t.* into selected_trip from public.trips t where t.id=p_trip_id and t.status='requested'
 and t.assigned_driver_id is null and t.assigned_vehicle_id is null for update;
 if not found then raise exception 'Trip request is no longer available'; end if;
 select o.* into selected_offer from public.trip_driver_offers o where o.trip_id=p_trip_id and o.driver_id=current_driver
 and o.vehicle_id=p_vehicle_id and o.status='pending' and o.expires_at>now() for update;
 if not found then perform public.dispatch_next_trip_offer(p_trip_id); return false; end if;
 perform 1 from public.profiles p where p.id=current_driver and p.role='driver' for update;
 if not found then raise exception 'Driver profile required'; end if;
 -- The profile row above is also locked before suspension inserts/updates.
 -- Use actual wall time: an acceptance transaction can have started before
 -- a suspension committed while it waited for that lock.
 if exists (
   select 1 from public.driver_suspensions s
   where s.driver_id = current_driver
     and s.lifted_at is null
     and s.starts_at <= clock_timestamp()
     and (s.ends_at is null or s.ends_at > clock_timestamp())
 ) then
   -- Administrative withdrawal, not a driver decline. Commit the withdrawal
   -- with the next dispatch; never change the passenger's trip to accepted.
   update public.trip_driver_offers
      set status = 'superseded', responded_at = clock_timestamp()
    where id = selected_offer.id and driver_id = current_driver and status = 'pending';
   perform public.dispatch_next_trip_offer(p_trip_id);
   return false;
 end if;
 if exists(select 1 from public.trips active where active.assigned_driver_id=current_driver and active.status in ('accepted','driver_arriving','in_progress')) then
 raise exception 'Driver already has an active trip'; end if;
 select v.* into selected_vehicle from public.vehicles v where v.id=p_vehicle_id and v.driver_id=current_driver
 and v.verification_status='approved' and v.is_online=true and v.is_available=true and v.service_type=selected_trip.service_type
 and private.vehicle_matches_trip(v,selected_trip)
 and private.vehicle_has_current_authorization(v.id)
 and lower(btrim(v.service_province))=lower(btrim(selected_trip.pickup_province)) for update;
 if not found then raise exception 'Vehicle does not meet the trip capacity or equipment requirements'; end if;
 if selected_trip.pickup_latitude is null or selected_trip.pickup_longitude is null then raise exception 'Trip pickup GPS coordinates are required'; end if;
 select l.latitude,l.longitude into vehicle_latitude,vehicle_longitude from public.vehicle_locations l
 where l.vehicle_id=selected_vehicle.id and l.driver_id=current_driver and l.updated_at>=now()-interval '120 seconds';
 if not found then raise exception 'A fresh driver GPS position is required to accept this trip'; end if;
 distance_meters:=6371000*2*asin(sqrt(power(sin(radians((vehicle_latitude-selected_trip.pickup_latitude)/2)),2)
 +cos(radians(selected_trip.pickup_latitude))*cos(radians(vehicle_latitude))
 *power(sin(radians((vehicle_longitude-selected_trip.pickup_longitude)/2)),2)));
 if distance_meters>25000 then raise exception 'Pickup is outside the 25 km acceptance radius'; end if;
 update public.trips set assigned_driver_id=current_driver,assigned_vehicle_id=selected_vehicle.id,status='accepted',accepted_at=now(),updated_at=now()
 where id=p_trip_id and status='requested' and assigned_driver_id is null and assigned_vehicle_id is null;
 if not found then raise exception 'Trip request was already accepted'; end if;
 update public.vehicles set is_available=false,updated_at=now() where id=selected_vehicle.id and driver_id=current_driver;
 if not found then raise exception 'Vehicle availability changed; retry the request'; end if;
 update public.trip_driver_offers set status=case when id=selected_offer.id then 'accepted' else 'superseded' end,responded_at=now()
 where driver_id=current_driver and status='pending';
 return true;
end;
$function$;
revoke all on function public.accept_trip_request(uuid, uuid) from public, anon, authenticated, service_role;
grant execute on function public.accept_trip_request(uuid, uuid) to authenticated, service_role;
