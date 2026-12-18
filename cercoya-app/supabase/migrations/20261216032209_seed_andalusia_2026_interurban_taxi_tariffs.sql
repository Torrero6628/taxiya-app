-- Exported from the live Supabase project (applied directly, not previously in GitHub).

insert into public.taxi_meter_tariffs(
 jurisdiction_type,jurisdiction_code,jurisdiction_name,province,tariff_code,tariff_name,
 effective_from,effective_to,start_fare_cents,minimum_fare_cents,
 distance_unit_meters,distance_unit_fare_cents,time_unit_seconds,time_unit_fare_cents,
 waiting_minute_fare_cents,extras_cents,currency,status,official_source_url,official_source_title,
 verified_at,verified_by,created_at,updated_at
)
select 'autonomous_community',
       'ANDALUCIA-'||p.code||'-'||r.tariff_code,
       'Andalucía',p.province,r.tariff_code,r.tariff_name,
       date '2026-03-13',null,r.start_fare,r.minimum_fare,
       1000,r.km_fare,3600,r.hour_fare,null,
       jsonb_build_object('schedule',r.schedule,'distance_rounding','per kilometre or fraction','waiting_15_minute_cents',r.waiting_15,
         'flag_fare_applies_only_if_distance_under_meters',12000,'service_scope','interurban taxi journeys within Andalucía'),
       'EUR','draft','https://www.juntadeandalucia.es/boja/2026/49/46',
       'BOJA 49/2026, Resolución 05/03/2026 tarifas máximas taxi interurbano Andalucía',
       null,null,now(),now()
from (values
 ('AL','Almería'),('CA','Cádiz'),('CO','Córdoba'),('GR','Granada'),
 ('HU','Huelva'),('JA','Jaén'),('MA','Málaga'),('SE','Sevilla')
) p(code,province)
cross join (values
 ('T7','Tarifa 7 - interurbano laborables 06:00-22:00',366,383,71,1757,438,'L-V laborables 06:00-22:00'),
 ('T8','Tarifa 8 - interurbano nocturno, fines de semana y festivos',360,451,82,2071,518,'Sábados, domingos y festivos; laborables 22:00-06:00')
) r(tariff_code,tariff_name,start_fare,minimum_fare,km_fare,hour_fare,waiting_15,schedule)
on conflict(jurisdiction_code,tariff_code,effective_from) do nothing;
