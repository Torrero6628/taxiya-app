-- Exported from the live Supabase project (applied directly, not previously in GitHub).

create table if not exists public.taximeter_device_tariffs (
  device_id uuid not null references public.taximeter_devices(id) on delete cascade,
  tariff_id uuid not null references public.taxi_meter_tariffs(id) on delete restrict,
  assigned_at timestamptz not null default now(),
  primary key(device_id,tariff_id)
);
alter table public.taximeter_device_tariffs enable row level security;
alter table public.taximeter_device_tariffs force row level security;
drop policy if exists "TAXIYA deny client taximeter device tariffs" on public.taximeter_device_tariffs;
create policy "TAXIYA deny client taximeter device tariffs" on public.taximeter_device_tariffs
 for all to anon,authenticated using(false) with check(false);
revoke all on public.taximeter_device_tariffs from public,anon,authenticated;
grant all on public.taximeter_device_tariffs to service_role;

create or replace function public.register_taximeter_device_with_tariffs(
 p_vehicle_id uuid,p_provider text,p_device_id text,p_webhook_secret text,p_tariff_ids uuid[]
) returns uuid
language plpgsql security definer set search_path to ''
as $function$
declare vehicle_row record; tariff_id_value uuid; device_id_value uuid; today date;
begin
 today := (now() at time zone 'Europe/Madrid')::date;
 if p_vehicle_id is null or p_provider not in ('spartan_titan','taxitronic','hale','other')
   or nullif(btrim(p_device_id),'') is null or length(p_device_id)>160
   or p_webhook_secret is null or length(p_webhook_secret)<32
   or p_tariff_ids is null or cardinality(p_tariff_ids)<1 or cardinality(p_tariff_ids)>30
   or array_position(p_tariff_ids,null) is not null then
   raise exception 'Invalid taximeter registration details or tariff package';
 end if;
 if (select count(distinct x) from unnest(p_tariff_ids) x) <> cardinality(p_tariff_ids) then
   raise exception 'Duplicate tariff identifiers are not allowed';
 end if;
 select v.id,v.service_type,v.verification_status,v.service_province,v.service_autonomous_community,v.service_area
   into vehicle_row from public.vehicles v where v.id=p_vehicle_id for share;
 if not found or vehicle_row.service_type<>'taxi' or vehicle_row.verification_status<>'approved' then
   raise exception 'Taximeter requires an approved Taxi vehicle';
 end if;
 foreach tariff_id_value in array p_tariff_ids loop
   if not exists (
     select 1 from public.taxi_meter_tariffs x
      where x.id=tariff_id_value and x.status='active' and x.currency='EUR'
        and x.effective_from<=today and (x.effective_to is null or x.effective_to>=today)
        and lower(btrim(x.province))=lower(btrim(coalesce(vehicle_row.service_province,'')))
        and (
          x.jurisdiction_type='province'
          or (x.jurisdiction_type='municipality' and (
             lower(btrim(x.jurisdiction_name))=lower(btrim(coalesce(vehicle_row.service_area,'')))
             or exists(select 1 from public.taxi_meter_tariff_coverage c where c.tariff_id=x.id
                and lower(btrim(c.province))=lower(btrim(coalesce(vehicle_row.service_province,'')))
                and lower(btrim(c.municipality))=lower(btrim(coalesce(vehicle_row.service_area,''))))
          ))
          or (x.jurisdiction_type='autonomous_community'
             and lower(btrim(x.jurisdiction_name))=lower(btrim(coalesce(vehicle_row.service_autonomous_community,''))))
        )
   ) then raise exception 'Every assigned tariff must be active today and match the vehicle territory'; end if;
 end loop;
 insert into public.taximeter_devices(vehicle_id,provider,device_id,tariff_id,webhook_secret,is_active)
 values(p_vehicle_id,p_provider,btrim(p_device_id),p_tariff_ids[1],p_webhook_secret,true)
 returning id into device_id_value;
 insert into public.taximeter_device_tariffs(device_id,tariff_id)
 select device_id_value,x from unnest(p_tariff_ids) x;
 return device_id_value;
end;
$function$;
revoke all on function public.register_taximeter_device_with_tariffs(uuid,text,text,text,uuid[]) from public,anon,authenticated;
grant execute on function public.register_taximeter_device_with_tariffs(uuid,text,text,text,uuid[]) to service_role;

do $$
declare fn text;
begin
 fn:=pg_get_functiondef('public.record_verified_taximeter_reading(text,text,text,uuid,integer,text,text,integer,timestamp with time zone,timestamp with time zone)'::regprocedure);
 fn:=replace(fn,
  'if device_row.tariff_id is null or device_row.tariff_id is distinct from supplied_tariff_id then',
  'if not exists(select 1 from public.taximeter_device_tariffs dt where dt.device_id=device_row.id and dt.tariff_id=supplied_tariff_id) then');
 if position('taximeter_device_tariffs dt where dt.device_id=device_row.id' in fn)=0 then
   raise exception 'Could not harden taximeter reading against unassigned tariff codes';
 end if;
 execute fn;

 fn:=pg_get_functiondef('public.require_taximeter_before_taxi_trip_start()'::regprocedure);
 fn:=replace(fn,
  'if meter_row.tariff_id is null then raise exception ''An official active tariff must be assigned to this taximeter before starting a taxi trip''; end if;',
  'if not exists(select 1 from public.taximeter_device_tariffs dt where dt.device_id=meter_row.id) then raise exception ''An official active tariff package must be assigned to this taximeter before starting a taxi trip''; end if;');
 fn:=replace(fn,
  'select x.* into tariff_row from public.taxi_meter_tariffs x' || chr(10) ||
  '   where x.id=meter_row.tariff_id and x.status=''active'' and x.currency=''EUR''',
  'select x.* into tariff_row from public.taxi_meter_tariffs x join public.taximeter_device_tariffs dt on dt.tariff_id=x.id' || chr(10) ||
  '   where dt.device_id=meter_row.id and x.status=''active'' and x.currency=''EUR''');
 if position('dt.device_id=meter_row.id' in fn)=0 then
   raise exception 'Could not harden trip start against missing active device tariff package';
 end if;
 execute fn;
end $$;
