-- Exported from the live Supabase project (applied directly, not previously in GitHub).

create unique index if not exists taxi_meter_tariffs_source_version_uq
  on public.taxi_meter_tariffs (jurisdiction_code, tariff_code, effective_from);

insert into public.taxi_meter_tariffs (
 jurisdiction_type,jurisdiction_code,jurisdiction_name,province,tariff_code,tariff_name,
 effective_from,effective_to,start_fare_cents,minimum_fare_cents,
 distance_unit_meters,distance_unit_fare_cents,time_unit_seconds,time_unit_fare_cents,
 waiting_minute_fare_cents,extras_cents,currency,status,official_source_url,official_source_title,
 verified_at,verified_by,created_at,updated_at
) values
-- Madrid: official 2026 APC / city tariffs
('municipality','APC-MADRID','Área de Prestación Conjunta de Madrid','Madrid','T1','Tarifa 1 - laborables 07:00-21:00',date '2026-01-01',null,255,null,1000,140,3600,2700,null,
 jsonb_build_object('schedule','L-V laborables 07:00-21:00','initial_distance_meters',0,'meter_step_eur',0.05,'scope_note','APC Madrid; T1 horario diurno','source_page','BOCM 05/12/2025'),
 'EUR','draft','https://www.bocm.es/boletin/CM_Orden_BOCM/2025/12/05/BOCM-20251205-60.PDF','BOCM 290/2025, Resolución tarifas taxi Área de Prestación Conjunta de Madrid 2026',null,null,now(),now()),
('municipality','APC-MADRID','Área de Prestación Conjunta de Madrid','Madrid','T2','Tarifa 2 - nocturna y fines de semana',date '2026-01-01',null,320,null,1000,160,3600,2900,null,
 jsonb_build_object('schedule','Todos los días 21:00-07:00; sábados, domingos y festivos en municipio Madrid 07:00-21:00','initial_distance_meters',0,'meter_step_eur',0.05,'scope_note','APC Madrid; regla de fin de semana diurna restringida al municipio de Madrid'),
 'EUR','draft','https://www.bocm.es/boletin/CM_Orden_BOCM/2025/12/05/BOCM-20251205-60.PDF','BOCM 290/2025, Resolución tarifas taxi Área de Prestación Conjunta de Madrid 2026',null,null,now(),now()),
('municipality','28079','Madrid','Madrid','T3','Tarifa 3 - mínimo aeropuerto origen Barajas, destino exterior M-30',date '2026-01-01',null,2200,2200,1000,140,3600,2700,null,
 jsonb_build_object('schedule','24 horas; origen paradas terminales aeropuerto; destino exterior M-30; hasta 9.000 m; después tarifa ordinaria','initial_distance_meters',9000,'meter_step_eur',0.05,'precontracted_excluded',true),
 'EUR','draft','https://www.bocm.es/boletin/CM_Orden_BOCM/2025/12/05/BOCM-20251205-60.PDF','BOCM 290/2025, Resolución tarifas taxi Área de Prestación Conjunta de Madrid 2026',null,null,now(),now()),
('municipality','28079','Madrid','Madrid','T4','Tarifa 4 - precio fijo aeropuerto y zona interior M-30',date '2026-01-01',null,3300,3300,1000,0,3600,0,null,
 jsonb_build_object('schedule','24 horas; origen o destino aeropuerto y otro extremo dentro M-30','fixed_fare',true,'supplements_allowed',false,'meter_step_eur',0.05),
 'EUR','draft','https://www.bocm.es/boletin/CM_Orden_BOCM/2025/12/05/BOCM-20251205-60.PDF','BOCM 290/2025, Resolución tarifas taxi Área de Prestación Conjunta de Madrid 2026',null,null,now(),now()),
('municipality','28079','Madrid','Madrid','T7','Tarifa 7 - estaciones e IFEMA hasta 1.450 m',date '2026-01-01',null,800,800,1000,140,3600,2700,null,
 jsonb_build_object('schedule','24 horas; origen Atocha, Chamartín, Avenida de América, Méndez Álvaro o IFEMA; hasta 1.450 m; después tarifa ordinaria','initial_distance_meters',1450,'precontracted_excluded',true,'airport_destination_uses_T4',true),
 'EUR','draft','https://www.bocm.es/boletin/CM_Orden_BOCM/2025/12/05/BOCM-20251205-60.PDF','BOCM 290/2025, Resolución tarifas taxi Área de Prestación Conjunta de Madrid 2026',null,null,now(),now()),

-- Barcelona: AMB urban meter tariffs; area scope retained explicitly and not activated until coverage mapping exists
('municipality','AMB-BCN','Área Metropolitana de Barcelona (AMB)','Barcelona','T1','Tarifa T-1 - laborable diurna 08:00-20:00',date '2026-01-01',null,280,null,1000,135,3600,2775,null,
 jsonb_build_object('schedule','Días laborables 08:00-20:00','supplements',jsonb_build_object('airport',460,'moll_adossat',460,'fira_gran_via_lhospitalet',330,'sants_station',255,'vehicle_5_to_8_passengers',460),'scope_note','Ámbito metropolitano AMB; no aplicar fuera de municipios cubiertos'),
 'EUR','draft','https://taxi.amb.cat/es/usuaris/tarifes-del-taxi','AMB - Tarifas urbanas taxi 2026',null,null,now(),now()),
('municipality','AMB-BCN','Área Metropolitana de Barcelona (AMB)','Barcelona','T2','Tarifa T-2 - laborable nocturna, sábados y festivos',date '2026-01-01',null,280,null,1000,166,3600,2775,null,
 jsonb_build_object('schedule','Laborables 20:00-08:00; sábados y festivos','supplements',jsonb_build_object('airport',460,'moll_adossat',460,'fira_gran_via_lhospitalet',330,'sants_station',255,'vehicle_5_to_8_passengers',460,'special_nights',460),'scope_note','Ámbito metropolitano AMB; no aplicar fuera de municipios cubiertos'),
 'EUR','draft','https://taxi.amb.cat/es/usuaris/tarifes-del-taxi','AMB - Tarifas urbanas taxi 2026',null,null,now(),now()),
('municipality','AMB-BCN','Área Metropolitana de Barcelona (AMB)','Barcelona','T4','Tarifa T-4 - precio fijo Aeropuerto-Moll Adossat',date '2026-01-01',null,4600,4600,1000,0,3600,0,null,
 jsonb_build_object('fixed_fare',true,'schedule','Solo trayectos Moll Adossat - Aeropuerto Barcelona y viceversa','supplements_included',true,'scope_note','Ámbito metropolitano AMB'),
 'EUR','draft','https://taxi.amb.cat/es/usuaris/tarifes-del-taxi','AMB - Tarifas urbanas taxi 2026',null,null,now(),now()),

-- Valencia APC, effective on publication date 30 Dec 2025
('municipality','APC-VALENCIA','Área de Prestación Conjunta de València','Valencia','T1','Tarifa 1 - urbana diurna',date '2025-12-30',null,200,495,1000,136,3600,2495,null,
 jsonb_build_object('schedule','Tarifa 1; franja horaria según Orden 8/2025','minimum_day',495,'airport_origin_minimum',1250,'max_pickup_generic',500,'max_pickup_exception',810,'source_cve','DOGV-C-2025-52522'),
 'EUR','draft','https://dogv.gva.es/','DOGV 10271, Resolución 18/12/2025 tarifas urbanas taxi APC València, CVE DOGV-C-2025-52522',null,null,now(),now()),
('municipality','APC-VALENCIA','Área de Prestación Conjunta de València','Valencia','T2','Tarifa 2 - urbana nocturna',date '2025-12-30',null,260,720,1000,148,3600,2870,null,
 jsonb_build_object('schedule','Tarifa 2; franja horaria según Orden 8/2025','minimum_night',720,'airport_origin_minimum',1250,'max_pickup_generic',500,'max_pickup_exception',810,'source_cve','DOGV-C-2025-52522'),
 'EUR','draft','https://dogv.gva.es/','DOGV 10271, Resolución 18/12/2025 tarifas urbanas taxi APC València, CVE DOGV-C-2025-52522',null,null,now(),now()),

-- Málaga municipal tariffs approved 9 Feb 2026
('municipality','29067','Málaga','Málaga','T1','Tarifa 1 - urbana laborables 06:00-22:00',date '2026-02-09',null,188,461,1000,105,3600,2415,null,
 jsonb_build_object('schedule','L-V laborables 06:00-22:00','supplements',jsonb_build_object('baggage_each',58,'airport_origin_or_destination',649,'00_06_hours',223,'fairground_official_rank',443,'from_fifth_seat',279,'maritime_station',945,'FYCMA_origin',1035)),
 'EUR','draft','https://www.juntadeandalucia.es/boja/2026/41/23','BOJA 41/2026, Resolución 09/02/2026 tarifas urbanas autotaxis Málaga',null,null,now(),now()),
('municipality','29067','Málaga','Málaga','T2','Tarifa 2 - urbana nocturna y festivos',date '2026-02-09',null,227,561,1000,125,3600,2898,null,
 jsonb_build_object('schedule','Laborables 00:00-06:00 y 22:00-24:00 (excepto viernes/vísperas); sábados, domingos y festivos 06:00-22:00; periodos especiales según resolución','supplements',jsonb_build_object('baggage_each',58,'airport_origin_or_destination',649,'00_06_hours',223,'fairground_official_rank',443,'from_fifth_seat',279,'maritime_station',945,'FYCMA_origin',1035)),
 'EUR','draft','https://www.juntadeandalucia.es/boja/2026/41/23','BOJA 41/2026, Resolución 09/02/2026 tarifas urbanas autotaxis Málaga',null,null,now(),now()),
('municipality','29067','Málaga','Málaga','T3','Tarifa 3 - urbana especial nocturna y festivos',date '2026-02-09',null,259,640,1000,143,3600,3105,null,
 jsonb_build_object('schedule','Viernes/vísperas 22:00-24:00; sábados, domingos y festivos 00:00-06:00 y 22:00-24:00; Semana Santa/Feria según resolución','supplements',jsonb_build_object('baggage_each',58,'airport_origin_or_destination',649,'00_06_hours',223,'fairground_official_rank',443,'from_fifth_seat',279,'maritime_station',945,'FYCMA_origin',1035)),
 'EUR','draft','https://www.juntadeandalucia.es/boja/2026/41/23','BOJA 41/2026, Resolución 09/02/2026 tarifas urbanas autotaxis Málaga',null,null,now(),now()),
('municipality','29067','Málaga','Málaga','T4','Tarifa 4 - aeropuerto, horario Tarifa 1',date '2026-02-09',null,188,1824,1000,105,3600,2415,null,
 jsonb_build_object('schedule','Mismo horario T1, con origen aeropuerto','supplements',jsonb_build_object('baggage_each',58,'airport_origin_or_destination',649,'00_06_hours',223,'fairground_official_rank',443,'from_fifth_seat',279,'maritime_station',945,'FYCMA_origin',1035)),
 'EUR','draft','https://www.juntadeandalucia.es/boja/2026/41/23','BOJA 41/2026, Resolución 09/02/2026 tarifas urbanas autotaxis Málaga',null,null,now(),now()),
('municipality','29067','Málaga','Málaga','T5','Tarifa 5 - aeropuerto, horario Tarifa 2',date '2026-02-09',null,227,2248,1000,125,3600,2898,null,
 jsonb_build_object('schedule','Mismo horario T2, con origen aeropuerto','supplements',jsonb_build_object('baggage_each',58,'airport_origin_or_destination',649,'00_06_hours',223,'fairground_official_rank',443,'from_fifth_seat',279,'maritime_station',945,'FYCMA_origin',1035)),
 'EUR','draft','https://www.juntadeandalucia.es/boja/2026/41/23','BOJA 41/2026, Resolución 09/02/2026 tarifas urbanas autotaxis Málaga',null,null,now(),now()),
('municipality','29067','Málaga','Málaga','T9','Tarifa 9 - aeropuerto, horario Tarifa 3',date '2026-02-09',null,259,2580,1000,143,3600,3105,null,
 jsonb_build_object('schedule','Mismo horario T3, con origen aeropuerto','supplements',jsonb_build_object('baggage_each',58,'airport_origin_or_destination',649,'00_06_hours',223,'fairground_official_rank',443,'from_fifth_seat',279,'maritime_station',945,'FYCMA_origin',1035)),
 'EUR','draft','https://www.juntadeandalucia.es/boja/2026/41/23','BOJA 41/2026, Resolución 09/02/2026 tarifas urbanas autotaxis Málaga',null,null,now(),now()),

-- Sevilla municipal tariffs approved 27 Jan 2026
('municipality','41091','Sevilla','Sevilla','T1','Tarifa 1 - urbana laborables 07:00-21:00',date '2026-01-27',null,170,462,1000,116,3600,2647,null,
 jsonb_build_object('schedule','L-V laborables 07:00-21:00','supplements',jsonb_build_object('baggage_each_over_10kg_max4',57,'santa_justa_departure',370,'prado_san_sebastian_or_plaza_armas',263,'special_airport_control_sites',581)),
 'EUR','draft','https://www.juntadeandalucia.es/boja/2026/52/48','BOJA 52/2026, Resolución 27/01/2026 tarifas autotaxis municipio Sevilla',null,null,now(),now()),
('municipality','41091','Sevilla','Sevilla','T2','Tarifa 2 - urbana nocturna, festivos y horarios especiales',date '2026-01-27',null,202,566,1000,143,3600,3264,null,
 jsonb_build_object('schedule','L-J 00:00-07:00 y 21:00-24:00; V/vísperas 00:00-07:00 y 21:00-22:00; sábados/domingos/festivos 07:00-22:00; excepciones Semana Santa/Feria según resolución','supplements',jsonb_build_object('baggage_each_over_10kg_max4',57,'santa_justa_departure',370,'prado_san_sebastian_or_plaza_armas',263,'special_airport_control_sites',581)),
 'EUR','draft','https://www.juntadeandalucia.es/boja/2026/52/48','BOJA 52/2026, Resolución 27/01/2026 tarifas autotaxis municipio Sevilla',null,null,now(),now()),
('municipality','41091','Sevilla','Sevilla','T3','Tarifa 3 - urbana especial nocturna/festivos',date '2026-01-27',null,253,709,1000,178,3600,4080,null,
 jsonb_build_object('schedule','Viernes/vísperas 22:00-24:00; sábados/domingos/festivos 00:00-07:00 y 22:00-24:00; Semana Santa/Feria según resolución','supplements',jsonb_build_object('baggage_each_over_10kg_max4',57,'santa_justa_departure',370,'prado_san_sebastian_or_plaza_armas',263,'special_airport_control_sites',581)),
 'EUR','draft','https://www.juntadeandalucia.es/boja/2026/52/48','BOJA 52/2026, Resolución 27/01/2026 tarifas autotaxis municipio Sevilla',null,null,now(),now()),
('municipality','41091','Sevilla','Sevilla','T4','Tarifa 4 - aeropuerto fija laborables diurna',date '2026-01-27',null,2600,2600,1000,0,3600,0,null,
 jsonb_build_object('fixed_fare',true,'schedule','Aeropuerto: L-V laborables 07:00-21:00','airport_route_only',true,'meter_pickup_cap_minimum_fare',true),
 'EUR','draft','https://www.juntadeandalucia.es/boja/2026/52/48','BOJA 52/2026, Resolución 27/01/2026 tarifas autotaxis municipio Sevilla',null,null,now(),now()),
('municipality','41091','Sevilla','Sevilla','T5','Tarifa 5 - aeropuerto fija nocturna/festivos',date '2026-01-27',null,2900,2900,1000,0,3600,0,null,
 jsonb_build_object('fixed_fare',true,'schedule','Aeropuerto: L-V laborables 00:00-07:00 y 21:00-24:00; sábados, domingos y festivos 00:00-24:00; periodos especiales según resolución','airport_route_only',true,'meter_pickup_cap_minimum_fare',true),
 'EUR','draft','https://www.juntadeandalucia.es/boja/2026/52/48','BOJA 52/2026, Resolución 27/01/2026 tarifas autotaxis municipio Sevilla',null,null,now(),now())
on conflict (jurisdiction_code, tariff_code, effective_from) do nothing;
