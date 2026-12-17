-- Exported from the live Supabase project (applied directly, not previously in GitHub).

update public.taxi_meter_tariffs
set effective_to=date '2026-12-31',updated_at=now()
where jurisdiction_code in ('APC-MADRID','28079')
  and effective_from=date '2026-01-01' and effective_to is null;

insert into public.taxi_meter_tariffs (
 jurisdiction_type,jurisdiction_code,jurisdiction_name,province,tariff_code,tariff_name,
 effective_from,effective_to,start_fare_cents,minimum_fare_cents,
 distance_unit_meters,distance_unit_fare_cents,time_unit_seconds,time_unit_fare_cents,
 waiting_minute_fare_cents,extras_cents,currency,status,official_source_url,official_source_title,
 verified_at,verified_by,created_at,updated_at
) values
('municipality','APC-MADRID','Área de Prestación Conjunta de Madrid','Madrid','T1','Tarifa 1 2027 - laborables 07:00-21:00',date '2027-01-01',null,260,null,1000,150,3600,2900,null,
 jsonb_build_object('schedule','L-V laborables 07:00-21:00','initial_distance_meters',0,'scope_note','APC Madrid 2027; pendiente de cotejo de programación de taxímetro','source_type','Ayuntamiento de Madrid nota oficial 18/11/2026','approval_reference','BOAM 10271/4756, 11/12/2026'),
 'EUR','draft','https://diario.madrid.es/blog/notas-de-prensa/el-ayuntamiento-y-las-tres-asociaciones-del-taxi-acuerdan-actualizar-las-tarifas-un-483-para-2027/','Ayuntamiento de Madrid - propuesta oficial de tarifas taxi 2027; resolución BOAM 10271/4756',null,null,now(),now()),
('municipality','APC-MADRID','Área de Prestación Conjunta de Madrid','Madrid','T2','Tarifa 2 2027 - nocturna y fines de semana',date '2027-01-01',null,325,null,1000,170,3600,3100,null,
 jsonb_build_object('schedule','Todos los días 21:00-07:00; sábados, domingos y festivos 07:00-21:00','initial_distance_meters',0,'scope_note','APC Madrid 2027; pendiente de cotejo de programación de taxímetro','approval_reference','BOAM 10271/4756, 11/12/2026'),
 'EUR','draft','https://diario.madrid.es/blog/notas-de-prensa/el-ayuntamiento-y-las-tres-asociaciones-del-taxi-acuerdan-actualizar-las-tarifas-un-483-para-2027/','Ayuntamiento de Madrid - propuesta oficial de tarifas taxi 2027; resolución BOAM 10271/4756',null,null,now(),now()),
('municipality','28079','Madrid','Madrid','T3','Tarifa 3 2027 - mínimo aeropuerto origen Barajas, destino exterior M-30',date '2027-01-01',null,2200,2200,1000,150,3600,2900,null,
 jsonb_build_object('schedule','24 horas; origen paradas terminales aeropuerto; destino exterior M-30; hasta 9.000 m; después tarifa ordinaria','initial_distance_meters',9000,'precontracted_excluded',true,'approval_reference','BOAM 10271/4756, 11/12/2026'),
 'EUR','draft','https://diario.madrid.es/blog/notas-de-prensa/el-ayuntamiento-y-las-tres-asociaciones-del-taxi-acuerdan-actualizar-las-tarifas-un-483-para-2027/','Ayuntamiento de Madrid - propuesta oficial de tarifas taxi 2027; resolución BOAM 10271/4756',null,null,now(),now()),
('municipality','28079','Madrid','Madrid','T4','Tarifa 4 2027 - precio fijo aeropuerto y zona interior M-30',date '2027-01-01',null,3400,3400,1000,0,3600,0,null,
 jsonb_build_object('fixed_fare',true,'schedule','24 horas; origen o destino aeropuerto y otro extremo dentro M-30','supplements_allowed',false,'approval_reference','BOAM 10271/4756, 11/12/2026'),
 'EUR','draft','https://diario.madrid.es/blog/notas-de-prensa/el-ayuntamiento-y-las-tres-asociaciones-del-taxi-acuerdan-actualizar-las-tarifas-un-483-para-2027/','Ayuntamiento de Madrid - propuesta oficial de tarifas taxi 2027; resolución BOAM 10271/4756',null,null,now(),now()),
('municipality','28079','Madrid','Madrid','T7','Tarifa 7 2027 - estaciones e IFEMA hasta 1.450 m',date '2027-01-01',null,850,850,1000,150,3600,2900,null,
 jsonb_build_object('schedule','24 horas; origen Atocha, Chamartín, Avenida de América, Méndez Álvaro o IFEMA; hasta 1.450 m; después tarifa ordinaria','initial_distance_meters',1450,'precontracted_excluded',true,'approval_reference','BOAM 10271/4756, 11/12/2026'),
 'EUR','draft','https://diario.madrid.es/blog/notas-de-prensa/el-ayuntamiento-y-las-tres-asociaciones-del-taxi-acuerdan-actualizar-las-tarifas-un-483-para-2027/','Ayuntamiento de Madrid - propuesta oficial de tarifas taxi 2027; resolución BOAM 10271/4756',null,null,now(),now())
on conflict (jurisdiction_code,tariff_code,effective_from) do nothing;
