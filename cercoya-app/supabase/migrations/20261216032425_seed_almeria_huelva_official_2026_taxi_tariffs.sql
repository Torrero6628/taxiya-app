-- Exported from the live Supabase project (applied directly, not previously in GitHub).

insert into public.taxi_meter_tariffs(
 jurisdiction_type,jurisdiction_code,jurisdiction_name,province,tariff_code,tariff_name,
 effective_from,effective_to,start_fare_cents,minimum_fare_cents,
 distance_unit_meters,distance_unit_fare_cents,time_unit_seconds,time_unit_fare_cents,
 waiting_minute_fare_cents,extras_cents,currency,status,official_source_url,official_source_title,
 verified_at,verified_by,created_at,updated_at
) values
-- Almería, municipal urban + periurban rates authorized 20 Feb 2026
('municipality','04013','Almería','Almería','T1','Tarifa 1 - urbana laborables 06:00-21:00',date '2026-02-20',null,172,451,1000,95,3600,2265,null,
 jsonb_build_object('schedule','Laborables 06:00-21:00','airport_service_minimum',1539,'supplements',jsonb_build_object('baggage_each',71,'pet',209,'passenger_from_fifth',105,'airport_city',551,'25_dec_and_1_jan_00_08',237)),
 'EUR','draft','https://www.juntadeandalucia.es/boja/2026/102/20','BOJA 102/2026, Resolución 20/02/2026 tarifas urbanas autotaxis Almería',null,null,now(),now()),
('municipality','04013','Almería','Almería','T2','Tarifa 2 - urbana nocturna y festivos',date '2026-02-20',null,210,556,1000,117,3600,2903,null,
 jsonb_build_object('schedule','Laborables 21:00-06:00; fines de semana desde viernes 21:00 hasta lunes 06:00; festivos 00:00-24:00; excepciones según resolución','airport_service_minimum',1818,'supplements',jsonb_build_object('baggage_each',71,'pet',209,'passenger_from_fifth',105,'airport_city',551,'25_dec_and_1_jan_00_08',237)),
 'EUR','draft','https://www.juntadeandalucia.es/boja/2026/102/20','BOJA 102/2026, Resolución 20/02/2026 tarifas urbanas autotaxis Almería',null,null,now(),now()),
('municipality','04013','Almería','Almería','T3','Tarifa 3 - Semana Santa, Feria y noches especiales',date '2026-02-20',null,260,687,1000,145,3600,3592,null,
 jsonb_build_object('schedule','Semana Santa 21:00-07:00; Feria desde 00:00 del comienzo hasta 09:00 del final; 24/31 diciembre y 5 enero 21:00-08:00','airport_service_minimum',2250,'supplements',jsonb_build_object('baggage_each',71,'pet',209,'passenger_from_fifth',105,'airport_city',551,'25_dec_and_1_jan_00_08',237)),
 'EUR','draft','https://www.juntadeandalucia.es/boja/2026/102/20','BOJA 102/2026, Resolución 20/02/2026 tarifas urbanas autotaxis Almería',null,null,now(),now()),
('municipality','04013','Almería','Almería','T4','Tarifa 4 - periurbana diurna',date '2026-02-20',null,172,718,1000,146,3600,2265,null,
 jsonb_build_object('schedule','Zonas periurbanas; laborables 06:00-21:00','periurban_area',jsonb_build_array('La Almadraba de Monteleva','San Miguel del Cabo de Gata','Cuevas de los Ubedas','Pujaire','Cuevas de los Medinas','Ruescas','Retamar del Toyo','El Alquian','Costacabana','Castell del Rey','La Cañada de San Urbano','Loma Cabrera','San Vicente','Los Partidores','El Mami'),'airport_service_minimum',1539,'supplements',jsonb_build_object('baggage_each',71,'pet',209,'passenger_from_fifth',105,'airport_city',551,'25_dec_and_1_jan_00_08',237)),
 'EUR','draft','https://www.juntadeandalucia.es/boja/2026/102/20','BOJA 102/2026, Resolución 20/02/2026 tarifas urbanas autotaxis Almería',null,null,now(),now()),
('municipality','04013','Almería','Almería','T5','Tarifa 5 - periurbana nocturna y festivos',date '2026-02-20',null,210,923,1000,168,3600,2903,null,
 jsonb_build_object('schedule','Zonas periurbanas; laborables 21:00-06:00, fines de semana y festivos según resolución','periurban_area',jsonb_build_array('La Almadraba de Monteleva','San Miguel del Cabo de Gata','Cuevas de los Ubedas','Pujaire','Cuevas de los Medinas','Ruescas','Retamar del Toyo','El Alquian','Costacabana','Castell del Rey','La Cañada de San Urbano','Loma Cabrera','San Vicente','Los Partidores','El Mami'),'airport_service_minimum',1818,'supplements',jsonb_build_object('baggage_each',71,'pet',209,'passenger_from_fifth',105,'airport_city',551,'25_dec_and_1_jan_00_08',237)),
 'EUR','draft','https://www.juntadeandalucia.es/boja/2026/102/20','BOJA 102/2026, Resolución 20/02/2026 tarifas urbanas autotaxis Almería',null,null,now(),now()),
('municipality','04013','Almería','Almería','T6','Tarifa 6 - periurbana especial',date '2026-02-20',null,260,1015,1000,193,3600,3592,null,
 jsonb_build_object('schedule','Zonas periurbanas; Semana Santa, Feria y noches especiales según resolución','periurban_area',jsonb_build_array('La Almadraba de Monteleva','San Miguel del Cabo de Gata','Cuevas de los Ubedas','Pujaire','Cuevas de los Medinas','Ruescas','Retamar del Toyo','El Alquian','Costacabana','Castell del Rey','La Cañada de San Urbano','Loma Cabrera','San Vicente','Los Partidores','El Mami'),'airport_service_minimum',2250,'supplements',jsonb_build_object('baggage_each',71,'pet',209,'passenger_from_fifth',105,'airport_city',551,'25_dec_and_1_jan_00_08',237)),
 'EUR','draft','https://www.juntadeandalucia.es/boja/2026/102/20','BOJA 102/2026, Resolución 20/02/2026 tarifas urbanas autotaxis Almería',null,null,now(),now()),

-- Huelva, municipal rates authorized 12 June 2026
('municipality','21041','Huelva','Huelva','T1','Tarifa 1 - diurna',date '2026-06-12',null,167,394,1000,86,3600,2253,null,
 jsonb_build_object('schedule','Diurna; tarifa 2 horarios y suplementos especiales según resolución','supplements',jsonb_build_object('baggage_over_60cm',54,'weekend_night_00_06',134,'industrial_estate_return',96,'Calderon_street_return',96,'Ciudad_Ninos_return',96,'Club_Nautico_return',220,'Fortiz_return',220,'call',50)),
 'EUR','draft','https://www.juntadeandalucia.es/boja/2026/117/16.html','BOJA 117/2026, Resolución 12/06/2026 tarifas urbanas autotaxis Huelva',null,null,now(),now()),
('municipality','21041','Huelva','Huelva','T2','Tarifa 2 - nocturna, sábados, domingos y festivos',date '2026-06-12',null,192,475,1000,108,3600,2679,null,
 jsonb_build_object('schedule','Sábados, domingos y festivos 00:00-24:00; laborables 21:00-06:00; Semana Santa, Colombinas, Cinta y Navidad según resolución','supplements',jsonb_build_object('baggage_over_60cm',53,'weekend_night_00_06',133,'industrial_estate_return',95,'Calderon_street_return',95,'Ciudad_Ninos_return',95,'Club_Nautico_return',218,'Fortiz_return',218,'call',50,'colombinas_and_holiday_special_markup_bps',2500)),
 'EUR','draft','https://www.juntadeandalucia.es/boja/2026/117/16.html','BOJA 117/2026, Resolución 12/06/2026 tarifas urbanas autotaxis Huelva',null,null,now(),now())
on conflict(jurisdiction_code,tariff_code,effective_from) do nothing;
