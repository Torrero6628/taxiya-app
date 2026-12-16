alter table public.trips
 add column if not exists driver_arrived_at timestamptz,
 add column if not exists driver_arrival_accuracy_m numeric(7,2),
 add column if not exists passenger_boarding_confirmed_at timestamptz,
 add column if not exists passenger_boarding_confirmed_by uuid references auth.users(id) on delete set null,
 add column if not exists waiting_duration_seconds integer;
alter table public.trips drop constraint if exists trips_driver_arrival_accuracy_check;
alter table public.trips add constraint trips_driver_arrival_accuracy_check check (driver_arrival_accuracy_m is null or driver_arrival_accuracy_m between 0 and 1000);
alter table public.trips drop constraint if exists trips_waiting_duration_nonnegative_check;
alter table public.trips add constraint trips_waiting_duration_nonnegative_check check (waiting_duration_seconds is null or waiting_duration_seconds >= 0);

create or replace function public.mark_driver_arrived(p_trip_id uuid,p_accuracy_m numeric)
returns timestamptz language plpgsql security definer set search_path=''
as $function$
declare t public.trips%rowtype; distance_m double precision;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 if p_accuracy_m is null or p_accuracy_m < 0 or p_accuracy_m > 100 then raise exception 'GPS accuracy must be 100 metres or better'; end if;
 select * into t from public.trips where id=p_trip_id and assigned_driver_id=auth.uid() for update;
 if not found then raise exception 'Trip not found or not assigned to this driver'; end if;
 if t.status <> 'driver_arriving' then raise exception 'Driver must be on the way to the pickup'; end if;
 if t.driver_arrived_at is not null then return t.driver_arrived_at; end if;
 if t.pickup_latitude is null or t.pickup_longitude is null then raise exception 'Pickup coordinates are missing; arrival cannot be GPS-verified'; end if;
 if t.driver_latitude is null or t.driver_longitude is null or t.driver_location_updated_at is null or t.driver_location_updated_at < now()-interval '90 seconds' then raise exception 'Fresh driver GPS location is required'; end if;
 distance_m := 6371000 * 2 * asin(sqrt(power(sin(radians(t.driver_latitude-t.pickup_latitude)/2),2)+cos(radians(t.pickup_latitude))*cos(radians(t.driver_latitude))*power(sin(radians(t.driver_longitude-t.pickup_longitude)/2),2)));
 if distance_m > 150 then raise exception 'Driver is not within 150 metres of the pickup point'; end if;
 update public.trips set driver_arrived_at=now(),driver_arrival_accuracy_m=p_accuracy_m,updated_at=now() where id=p_trip_id;
 return now();
end;$function$;

create or replace function public.confirm_passenger_boarding(p_trip_id uuid)
returns timestamptz language plpgsql security definer set search_path=''
as $function$
declare t public.trips%rowtype;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 select * into t from public.trips where id=p_trip_id and passenger_id=auth.uid() for update;
 if not found then raise exception 'Trip not found for this passenger'; end if;
 if t.status <> 'driver_arriving' then raise exception 'Boarding can only be confirmed before the trip starts'; end if;
 if t.driver_arrived_at is null then raise exception 'The driver has not confirmed arrival yet'; end if;
 if t.passenger_boarding_confirmed_at is not null then return t.passenger_boarding_confirmed_at; end if;
 update public.trips set passenger_boarding_confirmed_at=now(),passenger_boarding_confirmed_by=auth.uid(),waiting_duration_seconds=greatest(0,floor(extract(epoch from (now()-t.driver_arrived_at)))::integer),updated_at=now() where id=p_trip_id;
 return now();
end;$function$;

create or replace function public.update_driver_trip_status(p_trip_id uuid,p_new_status text)
returns text language plpgsql security definer set search_path=''
as $function$
declare t public.trips%rowtype;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 if p_new_status not in ('driver_arriving','in_progress') then raise exception 'Invalid trip status; completion requires fare settlement'; end if;
 perform pg_advisory_xact_lock(7242026,41004);
 select * into t from public.trips where id=p_trip_id and assigned_driver_id=auth.uid() for update;
 if not found then raise exception 'Trip not found or not assigned to this driver'; end if;
 if t.status='accepted' and p_new_status='driver_arriving' then
   update public.trips set status='driver_arriving',updated_at=now() where id=p_trip_id;
 elsif t.status='driver_arriving' and p_new_status='in_progress' then
   if t.driver_arrived_at is null then raise exception 'Confirm GPS arrival before starting the trip'; end if;
   if t.passenger_boarding_confirmed_at is null or t.passenger_boarding_confirmed_by is distinct from t.passenger_id then raise exception 'Passenger boarding confirmation is required before starting the trip'; end if;
   update public.trips set status='in_progress',updated_at=now() where id=p_trip_id;
 else raise exception 'Invalid trip status transition';
 end if;
 return p_new_status;
end;$function$;

create or replace function public.begin_passenger_trip_cancellation(p_trip_id uuid,p_passenger_id uuid)
returns text language plpgsql security definer set search_path=''
as $function$
declare previous_status text;
begin
 select t.status into previous_status from public.trips t where t.id=p_trip_id and t.passenger_id=p_passenger_id and p_passenger_id=auth.uid() and t.assigned_driver_id is not null and t.status in ('accepted','driver_arriving') and t.passenger_boarding_confirmed_at is null for update;
 if not found then return null; end if;
 update public.trips set status='cancellation_pending',updated_at=now() where id=p_trip_id and passenger_id=p_passenger_id and status=previous_status and passenger_boarding_confirmed_at is null;
 if not found then return null; end if;
 return previous_status;
end;$function$;

revoke all on function public.mark_driver_arrived(uuid,numeric) from public,anon;
grant execute on function public.mark_driver_arrived(uuid,numeric) to authenticated;
revoke all on function public.confirm_passenger_boarding(uuid) from public,anon;
grant execute on function public.confirm_passenger_boarding(uuid) to authenticated;
revoke all on function public.update_driver_trip_status(uuid,text) from public,anon;
grant execute on function public.update_driver_trip_status(uuid,text) to authenticated;
revoke all on function public.begin_passenger_trip_cancellation(uuid,uuid) from public,anon;
grant execute on function public.begin_passenger_trip_cancellation(uuid,uuid) to authenticated;


create or replace function public.cancel_my_trip_request(p_trip_id uuid,p_passenger_id uuid,p_apply_cancellation_fee boolean)
returns jsonb language plpgsql security definer set search_path=''
as $function$
declare trip_row public.trips%rowtype; fee_required boolean:=false;
begin
 if coalesce(auth.role(),'') <> 'service_role' then raise exception 'Trusted server access required'; end if;
 select * into trip_row from public.trips where id=p_trip_id and passenger_id=p_passenger_id for update;
 if not found then raise exception 'Trip not found for this passenger'; end if;
 if trip_row.passenger_boarding_confirmed_at is not null then raise exception 'This trip cannot be cancelled after passenger boarding has been confirmed'; end if;
 if trip_row.status='cancelled' then
   if not coalesce(p_apply_cancellation_fee,false) and trip_row.cancellation_fee_status in ('pending','failed') then
     update public.trips set cancellation_fee_cents=0,cancellation_fee_status='none',stripe_cancellation_payment_intent_id=null,updated_at=now() where id=p_trip_id;
     return jsonb_build_object('cancelled',true,'fee_required',false,'fee_status','none');
   end if;
   return jsonb_build_object('cancelled',true,'fee_required',trip_row.cancellation_fee_cents=500,'fee_status',trip_row.cancellation_fee_status);
 end if;
 if trip_row.status='requested' then fee_required:=false;
 elsif trip_row.status in ('accepted','driver_arriving') then fee_required:=coalesce(p_apply_cancellation_fee,false);
 else raise exception 'This trip can no longer be cancelled'; end if;
 if trip_row.assigned_vehicle_id is not null then update public.vehicles set is_available=true,updated_at=now() where id=trip_row.assigned_vehicle_id and driver_id=trip_row.assigned_driver_id; end if;
 update public.trips set status='cancelled',cancelled_at=now(),updated_at=now(),cancellation_fee_cents=case when fee_required then 500 else 0 end,cancellation_fee_status=case when fee_required then 'pending' else 'none' end where id=p_trip_id;
 update public.trip_driver_offers set status='superseded',responded_at=now() where trip_id=p_trip_id and status='pending';
 return jsonb_build_object('cancelled',true,'fee_required',fee_required,'fee_status',case when fee_required then 'pending' else 'none' end);
end;$function$;
