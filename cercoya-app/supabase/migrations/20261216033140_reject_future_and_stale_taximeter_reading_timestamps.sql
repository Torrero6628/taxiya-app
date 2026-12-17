-- Exported from the live Supabase project (applied directly, not previously in GitHub).
-- Apply the same timestamp window at the database boundary as in the signed webhook.
do $migration$
declare fn text;
begin
 select pg_get_functiondef('public.record_verified_taximeter_reading(text,text,text,uuid,integer,text,text,integer,timestamptz,timestamptz)'::regprocedure) into fn;
 fn := replace(fn,
   'or p_currency is distinct from ''EUR'' or p_meter_ended_at is null',
   'or p_currency is distinct from ''EUR'' or p_meter_ended_at is null or p_meter_ended_at > now() + interval ''5 minutes'' or p_meter_ended_at < now() - interval ''24 hours''');
 if fn not like '%p_meter_ended_at > now() + interval%' then raise exception 'Could not add meter timestamp bounds'; end if;
 execute fn;
end
$migration$;
