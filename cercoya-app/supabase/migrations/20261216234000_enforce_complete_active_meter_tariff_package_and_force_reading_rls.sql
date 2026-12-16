-- Meter readings are backend-only; force RLS and require complete active tariff packages
-- for the registered vehicle territory at device registration time.
alter table public.taximeter_readings force row level security;

create or replace function public.register_taximeter_device_with_tariffs(
 p_vehicle_id uuid,p_provider text,p_device_id text,p_webhook_secret text,p_tariff_ids uuid[]
) returns uuid
language plpgsql security definer set search_path to ''
as $function$
declare vehicle_row record; tariff_id_value uuid; device_id_value uuid; today date; expected_count integer;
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
 select count(*) into expected_count
 from public.taxi_meter_tariffs x
 where x.status='active' and x.currency='EUR'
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
   );
 if expected_count=0 or expected_count<>cardinality(p_tariff_ids) then
   raise exception 'The device must receive the complete set of active tariffs for its registered territory';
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
