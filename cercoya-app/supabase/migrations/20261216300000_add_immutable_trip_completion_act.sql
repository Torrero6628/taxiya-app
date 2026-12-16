create extension if not exists pgcrypto;
alter table public.trips add column if not exists trip_started_at timestamptz;
create table if not exists public.trip_completion_acts (
 id uuid primary key default gen_random_uuid(), trip_id uuid not null unique references public.trips(id) on delete restrict,
 passenger_id uuid not null references auth.users(id) on delete restrict, driver_id uuid not null references auth.users(id) on delete restrict,
 snapshot jsonb not null, content_sha256 text not null check(content_sha256 ~ '^[0-9a-f]{64}$'),
 driver_confirmed_at timestamptz not null, passenger_confirmed_at timestamptz,
 passenger_confirmed_by uuid references auth.users(id) on delete restrict, created_at timestamptz not null default now(),
 constraint trip_act_passenger_ack_pair check((passenger_confirmed_at is null and passenger_confirmed_by is null) or (passenger_confirmed_at is not null and passenger_confirmed_by=passenger_id))
);
alter table public.trip_completion_acts enable row level security;
alter table public.trip_completion_acts force row level security;
drop policy if exists "Trip parties can read completion acts" on public.trip_completion_acts;
create policy "Trip parties can read completion acts" on public.trip_completion_acts for select to authenticated using((select auth.uid())=passenger_id or (select auth.uid())=driver_id);
revoke all on public.trip_completion_acts from public,anon,authenticated,service_role;
grant select on public.trip_completion_acts to authenticated;
create or replace function private.guard_trip_completion_act_update() returns trigger language plpgsql set search_path=''
as $function$
begin
 if new.id is distinct from old.id or new.trip_id is distinct from old.trip_id or new.passenger_id is distinct from old.passenger_id
 or new.driver_id is distinct from old.driver_id or new.snapshot is distinct from old.snapshot
 or new.content_sha256 is distinct from old.content_sha256 or new.driver_confirmed_at is distinct from old.driver_confirmed_at
 or new.created_at is distinct from old.created_at then raise exception 'Trip act content and driver confirmation are immutable'; end if;
 if old.passenger_confirmed_at is not null then
   if new.passenger_confirmed_at is distinct from old.passenger_confirmed_at or new.passenger_confirmed_by is distinct from old.passenger_confirmed_by then raise exception 'Passenger act confirmation is immutable once recorded'; end if;
 elsif new.passenger_confirmed_at is not null and new.passenger_confirmed_by is distinct from old.passenger_id then raise exception 'Passenger confirmation must belong to the trip passenger'; end if;
 return new;
end;$function$;
drop trigger if exists guard_trip_completion_act_update on public.trip_completion_acts;
create trigger guard_trip_completion_act_update before update on public.trip_completion_acts for each row execute function private.guard_trip_completion_act_update();
create or replace function private.guard_trip_completion_act_delete()
returns trigger language plpgsql set search_path=''
as $function$
begin
 raise exception 'Trip completion acts cannot be deleted';
end;$function$;
drop trigger if exists guard_trip_completion_act_delete on public.trip_completion_acts;
create trigger guard_trip_completion_act_delete before delete on public.trip_completion_acts
for each row execute function private.guard_trip_completion_act_delete();
create or replace function public.confirm_trip_completion_act(p_trip_id uuid) returns timestamptz language plpgsql security definer set search_path=''
as $function$
declare act public.trip_completion_acts%rowtype;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 select a.* into act from public.trip_completion_acts a join public.trips t on t.id=a.trip_id
 where a.trip_id=p_trip_id and a.passenger_id=auth.uid() and t.status='completed' for update of a;
 if not found then raise exception 'Completed trip act not found for this passenger'; end if;
 if act.passenger_confirmed_at is not null then return act.passenger_confirmed_at; end if;
 update public.trip_completion_acts set passenger_confirmed_at=now(),passenger_confirmed_by=auth.uid() where id=act.id and passenger_confirmed_at is null;
 return now();
end;$function$;
revoke all on function public.confirm_trip_completion_act(uuid) from public,anon;
grant execute on function public.confirm_trip_completion_act(uuid) to authenticated;

CREATE OR REPLACE FUNCTION public.update_driver_trip_status(p_trip_id uuid, p_new_status text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare t public.trips%rowtype;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 if p_new_status not in ('driver_arriving','in_progress') then
   raise exception 'Invalid trip status; completion requires fare settlement';
 end if;
 perform pg_advisory_xact_lock(7242026,41004);
 select * into t from public.trips where id=p_trip_id and assigned_driver_id=auth.uid() for update;
 if not found then raise exception 'Trip not found or not assigned to this driver'; end if;
 if t.status='accepted' and p_new_status='driver_arriving' then
   update public.trips set status='driver_arriving',updated_at=now() where id=p_trip_id;
 elsif t.status='driver_arriving' and p_new_status='in_progress' then
   if t.driver_arrived_at is null then raise exception 'Confirm GPS arrival before starting the trip'; end if;
   if t.passenger_boarding_confirmed_at is null or t.passenger_boarding_confirmed_by is distinct from t.passenger_id then
     raise exception 'Passenger boarding confirmation is required before starting the trip';
   end if;
   update public.trips set status='in_progress',trip_started_at=coalesce(trip_started_at,now()),updated_at=now() where id=p_trip_id;
 else
   raise exception 'Invalid trip status transition';
 end if;
 return p_new_status;
end;$function$
;
CREATE OR REPLACE FUNCTION public.complete_driver_trip(p_trip_id uuid)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare trip_row record; fare_cents integer; fee_cents integer; payout_cents integer; payment_row record;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  perform pg_advisory_xact_lock(7242026,41004);
  select t.id,t.passenger_id,t.assigned_driver_id,t.assigned_vehicle_id,t.status,t.service_type,
         t.quoted_fare_cents,t.meter_final_fare_cents,t.meter_verified_at,t.meter_source,
         t.fare_source,t.final_fare_cents,t.meter_tariff_id
    into trip_row from public.trips t
   where t.id=p_trip_id and t.assigned_driver_id=auth.uid() for update;
  if not found then raise exception 'Trip not found or not assigned to this driver'; end if;
  if trip_row.status<>'in_progress' or trip_row.final_fare_cents is not null then
    raise exception 'Only an unfinished in-progress trip can be completed';
  end if;
  if trip_row.service_type='taxi' then
    if trip_row.fare_source<>'verified_taximeter' or trip_row.meter_final_fare_cents is null
       or trip_row.meter_final_fare_cents<1 or trip_row.meter_verified_at is null
       or nullif(btrim(trip_row.meter_source),'') is null or trip_row.meter_tariff_id is null
       or not exists (
         select 1 from public.taximeter_readings r
         join public.taxi_meter_tariffs x on x.id=r.tariff_id
         where r.trip_id=trip_row.id and r.vehicle_id=trip_row.assigned_vehicle_id
           and r.tariff_id=trip_row.meter_tariff_id and r.fare_cents=trip_row.meter_final_fare_cents
           and x.effective_from <= (r.meter_ended_at at time zone 'Europe/Madrid')::date
           and (x.effective_to is null or x.effective_to >= (r.meter_ended_at at time zone 'Europe/Madrid')::date)
       ) then
      raise exception 'Taxi completion requires a verified reading from the official tariff valid at meter stop. Manual fare entry is not accepted.';
    end if;
    fare_cents:=trip_row.meter_final_fare_cents;
  elsif trip_row.service_type='vtc' then
    if trip_row.fare_source<>'server_vtc_quote' or trip_row.quoted_fare_cents is null or trip_row.quoted_fare_cents<1 then
      raise exception 'VTC completion requires a locked server-generated fare quote.';
    end if;
    fare_cents:=trip_row.quoted_fare_cents;
  else raise exception 'Unsupported trip service type';
  end if;
  if fare_cents>10000000 then raise exception 'Fare exceeds the permitted maximum'; end if;
  fee_cents:=round(fare_cents::numeric*500/10000)::integer;
  payout_cents:=fare_cents-fee_cents;
  update public.trips set status='completed',final_fare_cents=fare_cents,platform_fee_cents=fee_cents,
    driver_payout_cents=payout_cents,platform_commission_percent=5,completed_at=now(),updated_at=now()
   where id=p_trip_id and assigned_driver_id=auth.uid() and status='in_progress' and final_fare_cents is null;
  if not found then raise exception 'Trip completion conflict; refresh and try again'; end if;
  insert into public.trip_completion_acts(trip_id,passenger_id,driver_id,snapshot,content_sha256,driver_confirmed_at)
  select t.id,t.passenger_id,t.assigned_driver_id,jsonb_build_object('act_version',1,'trip_id',t.id,'service_type',t.service_type,'currency',t.currency,'pickup_address',t.pickup_address,'destination_address',t.destination_address,'requested_at',t.requested_at,'accepted_at',t.accepted_at,'driver_arrived_at',t.driver_arrived_at,'passenger_boarding_confirmed_at',t.passenger_boarding_confirmed_at,'waiting_duration_seconds',t.waiting_duration_seconds,'trip_started_at',t.trip_started_at,'completed_at',t.completed_at,'final_fare_cents',t.final_fare_cents,'fare_source',t.fare_source,'meter_verified_at',t.meter_verified_at,'meter_tariff_id',t.meter_tariff_id,'platform_commission_percent',t.platform_commission_percent,'platform_fee_cents',t.platform_fee_cents,'driver_payout_cents',t.driver_payout_cents),
    encode(extensions.digest(convert_to((jsonb_build_object('act_version',1,'trip_id',t.id,'service_type',t.service_type,'currency',t.currency,'pickup_address',t.pickup_address,'destination_address',t.destination_address,'requested_at',t.requested_at,'accepted_at',t.accepted_at,'driver_arrived_at',t.driver_arrived_at,'passenger_boarding_confirmed_at',t.passenger_boarding_confirmed_at,'waiting_duration_seconds',t.waiting_duration_seconds,'trip_started_at',t.trip_started_at,'completed_at',t.completed_at,'final_fare_cents',t.final_fare_cents,'fare_source',t.fare_source,'meter_verified_at',t.meter_verified_at,'meter_tariff_id',t.meter_tariff_id,'platform_commission_percent',t.platform_commission_percent,'platform_fee_cents',t.platform_fee_cents,'driver_payout_cents',t.driver_payout_cents))::text,'UTF8'),'sha256'),'hex'),t.completed_at
  from public.trips t where t.id=p_trip_id
  on conflict (trip_id) do nothing;
  insert into public.trip_payments(trip_id,passenger_id,driver_id,currency,amount_cents,platform_fee_cents,
    driver_payout_cents,commission_bps,commission_percent,payment_status,payment_provider)
  values(trip_row.id,trip_row.passenger_id,trip_row.assigned_driver_id,'EUR',fare_cents,fee_cents,payout_cents,500,5,'pending','stripe')
  on conflict(trip_id) do nothing;
  select p.passenger_id,p.driver_id,p.amount_cents,p.platform_fee_cents,p.driver_payout_cents,p.commission_bps,p.commission_percent
    into payment_row from public.trip_payments p where p.trip_id=trip_row.id for update;
  if not found or payment_row.passenger_id<>trip_row.passenger_id
     or payment_row.driver_id is distinct from trip_row.assigned_driver_id
     or payment_row.amount_cents<>fare_cents or payment_row.platform_fee_cents<>fee_cents
     or payment_row.driver_payout_cents<>payout_cents or payment_row.commission_bps<>500
     or payment_row.commission_percent<>5 then raise exception 'Payment ledger conflict; trip completion rolled back'; end if;
  if trip_row.assigned_vehicle_id is not null then
    update public.vehicles set is_available=is_online,updated_at=now()
     where id=trip_row.assigned_vehicle_id and driver_id=auth.uid() and verification_status='approved';
  end if;
  perform public.dispatch_waiting_trips();
  return 'completed';
end; $function$
;
