-- Exported from the live Supabase project (applied directly, not previously in GitHub).
-- Taximeter events are immutable and idempotency requires an exact payload match.
do $migration$
declare fn text;
begin
 select pg_get_functiondef('public.record_verified_taximeter_reading(text,text,text,uuid,integer,text,text,integer,timestamptz,timestamptz)'::regprocedure)
 into fn;
 fn := replace(fn,
   'select r.device_id,r.trip_id,r.fare_cents,r.meter_ended_at into existing_row',
   'select r.device_id,r.trip_id,r.fare_cents,r.meter_ended_at,r.tariff_id,r.distance_meters,r.meter_started_at into existing_row');
 fn := replace(fn,
   'existing_row.meter_ended_at=p_meter_ended_at then return ''duplicate'';',
   'existing_row.meter_ended_at=p_meter_ended_at and existing_row.tariff_id=supplied_tariff_id and existing_row.distance_meters is not distinct from p_distance_meters and existing_row.meter_started_at is not distinct from p_meter_started_at then return ''duplicate'';');
 if fn not like '%existing_row.tariff_id=supplied_tariff_id%' then
   raise exception 'Could not harden taximeter duplicate-event comparison';
 end if;
 execute fn;
end
$migration$;

-- No direct service-role writes to the evidence ledger. The narrowly scoped
-- SECURITY DEFINER RPC remains the only write path.
revoke insert, update, delete, truncate on public.taximeter_readings from service_role;
