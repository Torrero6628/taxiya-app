-- Exported from the live Supabase project (applied directly, not previously in GitHub).
create or replace function public.set_taximeter_device_tariff_codes(p_device_id uuid,p_codes jsonb)
returns integer language plpgsql security definer set search_path to ''
as $function$
declare assigned_count integer; code_count integer; inserted_count integer;
begin
 if p_device_id is null or p_codes is null or jsonb_typeof(p_codes) <> 'array'
    or jsonb_array_length(p_codes) < 1 or jsonb_array_length(p_codes) > 30 then
   raise exception 'A valid device and complete tariff-code mapping are required';
 end if;
 select count(*) into assigned_count from public.taximeter_device_tariffs where device_id=p_device_id;
 select count(*) into code_count from jsonb_to_recordset(p_codes) as x(tariff_id uuid,provider_tariff_code text);
 if assigned_count=0 or code_count<>assigned_count then raise exception 'Every assigned tariff must have exactly one device tariff code'; end if;
 if exists(select 1 from jsonb_to_recordset(p_codes) as x(tariff_id uuid,provider_tariff_code text)
   where x.tariff_id is null or x.provider_tariff_code is null or x.provider_tariff_code<>btrim(x.provider_tariff_code)
   or length(x.provider_tariff_code) not between 1 and 32 or x.provider_tariff_code !~ '^[A-Za-z0-9._-]+$')
 then raise exception 'Invalid device tariff code'; end if;
 if (select count(distinct upper(btrim(x.provider_tariff_code))) from jsonb_to_recordset(p_codes) as x(tariff_id uuid,provider_tariff_code text))<>code_count
 then raise exception 'Device tariff codes must be unique'; end if;
 if (select count(distinct x.tariff_id) from jsonb_to_recordset(p_codes) as x(tariff_id uuid,provider_tariff_code text))<>code_count
 then raise exception 'Each tariff must be mapped exactly once'; end if;
 if exists(select 1 from jsonb_to_recordset(p_codes) as x(tariff_id uuid,provider_tariff_code text)
   where not exists(select 1 from public.taximeter_device_tariffs a where a.device_id=p_device_id and a.tariff_id=x.tariff_id))
 then raise exception 'Mapped tariff is not assigned to this device'; end if;
 delete from public.taximeter_device_tariff_codes where device_id=p_device_id;
 insert into public.taximeter_device_tariff_codes(device_id,tariff_id,provider_tariff_code)
 select p_device_id,x.tariff_id,x.provider_tariff_code from jsonb_to_recordset(p_codes) as x(tariff_id uuid,provider_tariff_code text);
 get diagnostics inserted_count=row_count;
 return inserted_count;
end;
$function$;
revoke all on function public.set_taximeter_device_tariff_codes(uuid,jsonb) from public,anon,authenticated;
grant execute on function public.set_taximeter_device_tariff_codes(uuid,jsonb) to service_role;
