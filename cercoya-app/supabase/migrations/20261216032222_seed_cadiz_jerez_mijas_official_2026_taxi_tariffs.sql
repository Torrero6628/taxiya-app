-- Exported from the live Supabase project (applied directly, not previously in GitHub).

insert into public.taxi_meter_tariffs(
 jurisdiction_type,jurisdiction_code,jurisdiction_name,province,tariff_code,tariff_name,
 effective_from,effective_to,start_fare_cents,minimum_fare_cents,
 distance_unit_meters,distance_unit_fare_cents,time_unit_seconds,time_unit_fare_cents,
 waiting_minute_fare_cents,extras_cents,currency,status,official_source_url,official_source_title,
 verified_at,verified_by,created_at,updated_at
) values
-- Cádiz, municipal rates authorized 10 Nov 2026
('municipality','11012','Cádiz','Cádiz','T1','Tarifa 1 - laborables 07:00-21:00',date '2026-11-10',null,162,415,1000,82,3600,2210,null,
 jsonb_build_object('schedule','L-V laborables 07:00-21:00','supplements',jsonb_build_object('baggage_over_60cm',59,'station_pickup',96,'shipyard_port_entrance',124,'Cortadura_Torregorda_destination',524,'passenger_from_fifth_each',106,'passenger_supplement_cap',210)),
 'EUR','draft','https://www.juntadeandalucia.es/boja/2026/237/39','BOJA 237/2026, Resolución 10/11/2026 tarifas autotaxi Cádiz',null,null,now(),now()),
('municipality','11012','Cádiz','Cádiz','T2','Tarifa 2 - nocturna, sábados, domingos y festivos',date '2026-11-10',null,202,517,1000,105,3600,2759,null,
 jsonb_build_object('schedule','Laborables 21:00-07:00; festivos, sábados y domingos 07:00-24:00; periodos especiales según resolución','supplements',jsonb_build_object('baggage_over_60cm',59,'station_pickup',96,'shipyard_port_entrance',124,'Cortadura_Torregorda_destination',524,'passenger_from_fifth_each',106,'passenger_supplement_cap',210)),
 'EUR','draft','https://www.juntadeandalucia.es/boja/2026/237/39','BOJA 237/2026, Resolución 10/11/2026 tarifas autotaxi Cádiz',null,null,now(),now()),
('municipality','11012','Cádiz','Cádiz','T3','Tarifa 3 - servicios especiales, +20% sobre T2',date '2026-11-10',null,242,620,1000,126,3600,3311,null,
 jsonb_build_object('schedule','Servicios especiales: fines de semana/festivos 00:00-07:00; Carnaval, Semana Santa y Navidad según resolución','supplements',jsonb_build_object('baggage_over_60cm',59,'station_pickup',96,'shipyard_port_entrance',124,'Cortadura_Torregorda_destination',524,'passenger_from_fifth_each',106,'passenger_supplement_cap',210)),
 'EUR','draft','https://www.juntadeandalucia.es/boja/2026/237/39','BOJA 237/2026, Resolución 10/11/2026 tarifas autotaxi Cádiz',null,null,now(),now()),

-- Jerez de la Frontera, rates authorized 4 Feb 2026
('municipality','11020','Jerez de la Frontera','Cádiz','T1','Tarifa 1 - urbana diurna',date '2026-02-04',null,152,426,1000,88,3600,2146,null,
 jsonb_build_object('schedule','Laborables 07:00-21:00','supplements',jsonb_build_object('baggage_over_60cm',58,'from_fifth_passenger',150,'taxi_tour_hour',2770,'special_tariff_increment_bps',1250),
 'fixed_fares',jsonb_build_object('El Torno',2689,'Estella del Marqués',1067,'La Barca de la Florida',2993,'Nueva Jarilla',2369,'San Isidro del Guadalete',2542,'Torrecera',2993,'Cuartillos',1678,'El Mojo Gallardo',2740,'El Portal',921,'Gibalbín',3975,'La Corta',948,'La Ina',1746,'Las Pachecas',1691,'Las Tablas',1387,'Lomopardo',1201,'Los Albarizones',816,'Majarromaque',3418,'Mesas de Asta',2435,'Mesas de Santa Rosa',1134,'Puente de la Guareña',2356,'Rajamancera',2024,'Torremelgarejo',1612,'city_to_circuit_Montecastillo',1746,'airport_to_circuit_Montecastillo',2475)),
 'EUR','draft','https://www.juntadeandalucia.es/boja/2026/32/41','BOJA 32/2026, Resolución 04/02/2026 tarifas urbanas autotaxis Jerez de la Frontera',null,null,now(),now()),
('municipality','11020','Jerez de la Frontera','Cádiz','T2','Tarifa 2 - nocturna, fines de semana y festivos',date '2026-02-04',null,189,535,1000,111,3600,2683,null,
 jsonb_build_object('schedule','Sábados/festivos; laborables 21:00-07:00; Feria del Caballo; Semana Santa y periodos especiales según resolución','supplements',jsonb_build_object('baggage_over_60cm',58,'from_fifth_passenger',150,'special_tariff_increment_bps',1250),
 'fixed_fares',jsonb_build_object('El Torno',3352,'Estella del Marqués',1331,'La Barca de la Florida',3731,'Nueva Jarilla',2953,'San Isidro del Guadalete',3169,'Torrecera',3731,'Cuartillos',2092,'El Mojo Gallardo',3417,'El Portal',1150,'Gibalbín',4957,'La Corta',1182,'La Ina',2176,'Las Pachecas',2109,'Las Tablas',1728,'Lomopardo',1497,'Los Albarizones',1018,'Majarromaque',4262,'Mesas de Asta',3036,'Mesas de Santa Rosa',1415,'Puente de la Guareña',2938,'Rajamancera',2523,'Torremelgarejo',2010,'city_to_circuit_Montecastillo',2176,'airport_to_circuit_Montecastillo',3086)),
 'EUR','draft','https://www.juntadeandalucia.es/boja/2026/32/41','BOJA 32/2026, Resolución 04/02/2026 tarifas urbanas autotaxis Jerez de la Frontera',null,null,now(),now()),

-- Mijas, municipal rates authorized 11 Sep 2026
('municipality','29070','Mijas','Málaga','T1','Tarifa 1 - laborables 06:00-22:00',date '2026-09-11',null,331,483,1000,100,3600,2011,null,
 jsonb_build_object('schedule','L-V laborables 06:00-22:00','supplements',jsonb_build_object('baggage_more_than_two',120,'from_fifth_passenger',200)),
 'EUR','draft','https://www.juntadeandalucia.es/boja/2026/192/47','BOJA 192/2026, Resolución 11/09/2026 tarifas autotaxi Mijas',null,null,now(),now()),
('municipality','29070','Mijas','Málaga','T2','Tarifa 2 - nocturna, sábados, domingos y festivos',date '2026-09-11',null,397,630,1000,120,3600,2413,null,
 jsonb_build_object('schedule','Laborables 22:00-06:00; sábados, domingos y festivos 00:00-24:00','supplements',jsonb_build_object('baggage_more_than_two',120,'from_fifth_passenger',200)),
 'EUR','draft','https://www.juntadeandalucia.es/boja/2026/192/47','BOJA 192/2026, Resolución 11/09/2026 tarifas autotaxi Mijas',null,null,now(),now()),
('municipality','29070','Mijas','Málaga','T3','Tarifa 3 - 24 y 31 diciembre 22:00-08:00',date '2026-09-11',null,413,652,1000,125,3600,2513,null,
 jsonb_build_object('schedule','24 y 31 de diciembre 22:00-08:00','supplements',jsonb_build_object('baggage_more_than_two',120,'from_fifth_passenger',200)),
 'EUR','draft','https://www.juntadeandalucia.es/boja/2026/192/47','BOJA 192/2026, Resolución 11/09/2026 tarifas autotaxi Mijas',null,null,now(),now())
on conflict(jurisdiction_code,tariff_code,effective_from) do nothing;
