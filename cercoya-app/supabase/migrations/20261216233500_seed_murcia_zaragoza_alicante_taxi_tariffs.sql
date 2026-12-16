-- Official taxi meter tariff source records collected 16 Dec 2026.
-- These remain drafts until the exact tariff profiles/checksums are matched to approved meters.
insert into public.taxi_meter_tariffs(
 jurisdiction_type,jurisdiction_code,jurisdiction_name,province,tariff_code,tariff_name,
 effective_from,effective_to,start_fare_cents,minimum_fare_cents,
 distance_unit_meters,distance_unit_fare_cents,time_unit_seconds,time_unit_fare_cents,
 waiting_minute_fare_cents,extras_cents,currency,status,official_source_url,official_source_title,
 verified_at,verified_by,created_at,updated_at
) values
('municipality','30030','Murcia','Murcia','MUR-T1','Murcia urbana diurna laborables 07:00-22:00','2026-05-05',null,260,500,1000,115,3600,2285,null,
 jsonb_build_object('schedule','Laborables 07:00-22:00','supplements',jsonb_build_object('RENFE_bus_station',150,'port_airport_pickup',400,'baggage_each',70,'pet_except_assistance',130,'Christmas_Eve_New_Years_Eve_from_20',500,'seven_seater',400,'Bando_de_la_Huerta_Entierro_de_la_Sardina_from_20',500),'fixed_fares',jsonb_build_object('airport_fixed_fare',3700)),
 'EUR','draft','https://www.borm.es/services/boletin/ano/2026/numero/101/pdf#page=7','BORM 101/2026, Orden 27/04/2026, tarifas urbanas taxi Murcia, pp. 9958-9960',null,null,now(),now()),
('municipality','30030','Murcia','Murcia','MUR-T2','Murcia urbana nocturna 22:00-07:00','2026-05-05',null,360,700,1000,145,3600,2880,null,
 jsonb_build_object('schedule','Diaria 22:00-07:00','supplements',jsonb_build_object('RENFE_bus_station',150,'port_airport_pickup',400,'baggage_each',70,'pet_except_assistance',130,'Christmas_Eve_New_Years_Eve_from_20',500,'seven_seater',400,'Bando_de_la_Huerta_Entierro_de_la_Sardina_from_20',500),'fixed_fares',jsonb_build_object('airport_fixed_fare',3700)),
 'EUR','draft','https://www.borm.es/services/boletin/ano/2026/numero/101/pdf#page=7','BORM 101/2026, Orden 27/04/2026, tarifas urbanas taxi Murcia, pp. 9958-9960',null,null,now(),now()),
('municipality','30030','Murcia','Murcia','MUR-T3','Murcia urbana fin de semana y festivos 07:00-22:00','2026-05-05',null,340,600,1000,140,3600,2690,null,
 jsonb_build_object('schedule','Sábados, domingos y festivos 07:00-22:00','supplements',jsonb_build_object('RENFE_bus_station',150,'port_airport_pickup',400,'baggage_each',70,'pet_except_assistance',130,'Christmas_Eve_New_Years_Eve_from_20',500,'seven_seater',400,'Bando_de_la_Huerta_Entierro_de_la_Sardina_from_20',500),'fixed_fares',jsonb_build_object('airport_fixed_fare',3700)),
 'EUR','draft','https://www.borm.es/services/boletin/ano/2026/numero/101/pdf#page=7','BORM 101/2026, Orden 27/04/2026, tarifas urbanas taxi Murcia, pp. 9958-9960',null,null,now(),now()),
('municipality','50297','Zaragoza','Zaragoza','ZAR-T1','Zaragoza zona A laborables 07:00-22:00','2026-01-01',null,210,null,1000,94,3600,2632,null,
 jsonb_build_object('schedule','Zona A; laborables 07:00-22:00','radio_taxi_pickup_cap',365,'supplements',jsonb_build_object('airport_departure',600,'Feria_de_Muestras_departure',400,'Pilar_festivities',90,'Christmas_Eve_New_Years_Eve_22_to_08',265,'pet_if_accepted',90,'boot_or_luggage_compartment',90,'fifth_sixth_passenger',100)),
 'EUR','draft','https://www.zaragoza.es/contenidos/policia/taxi/tarifas-taxi26.pdf','Ayuntamiento de Zaragoza, Tarifas servicio de taxi año 2026 (PDF oficial)',null,null,now(),now()),
('municipality','50297','Zaragoza','Zaragoza','ZAR-T2','Zaragoza zona A nocturna, sábados, domingos y festivos','2026-01-01',null,280,null,1000,128,3600,3573,null,
 jsonb_build_object('schedule','Zona A; laborables 22:00-07:00; sábados, domingos, festivos y 24/31 diciembre 00:00-24:00','radio_taxi_pickup_cap',470,'supplements',jsonb_build_object('airport_departure',600,'Feria_de_Muestras_departure',400,'Pilar_festivities',90,'Christmas_Eve_New_Years_Eve_22_to_08',265,'pet_if_accepted',90,'boot_or_luggage_compartment',90,'fifth_sixth_passenger',100)),
 'EUR','draft','https://www.zaragoza.es/contenidos/policia/taxi/tarifas-taxi26.pdf','Ayuntamiento de Zaragoza, Tarifas servicio de taxi año 2026 (PDF oficial)',null,null,now(),now()),
('municipality','50297','Zaragoza','Zaragoza','ZAR-T3','Zaragoza zona B laborables 06:00-22:00','2026-01-01',null,210,null,1000,143,3600,1892,null,
 jsonb_build_object('schedule','Zona B; laborables 06:00-22:00; resto de conceptos al precio de tarifa 1','zone_scope','Desde el límite de zona A; requiere validación geográfica del taxímetro'),
 'EUR','draft','https://www.zaragoza.es/contenidos/policia/taxi/tarifas-taxi26.pdf','Ayuntamiento de Zaragoza, Tarifas servicio de taxi año 2026 (PDF oficial)',null,null,now(),now()),
('municipality','50297','Zaragoza','Zaragoza','ZAR-T4','Zaragoza zona B nocturna, domingos y festivos','2026-01-01',null,210,null,1000,158,3600,2154,null,
 jsonb_build_object('schedule','Zona B; laborables 22:00-06:00 y domingos/festivos 00:00-24:00; resto de conceptos al precio de tarifa 1','zone_scope','Desde el límite de zona A; requiere validación geográfica del taxímetro'),
 'EUR','draft','https://www.zaragoza.es/contenidos/policia/taxi/tarifas-taxi26.pdf','Ayuntamiento de Zaragoza, Tarifas servicio de taxi año 2026 (PDF oficial)',null,null,now(),now()),
('municipality','03014','Alicante','Alicante','ALC-T1','Alicante APC Tarifa 1 - diurna','2025-12-30',null,220,475,1000,135,3600,2444,null,
 jsonb_build_object('schedule','Según regulación del APC Alicante; Tarifa 1 diurna','max_pickup_fee',735,'max_pickup_fee_over_8km',1165),
 'EUR','draft','https://dogv.gva.es/datos/2025/12/30/pdf/2025_52508_es.pdf','DOGV 10271/30.12.2025, Resolución 18/12/2025 tarifas urbanas APC Alicante',null,null,now(),now()),
('municipality','03014','Alicante','Alicante','ALC-T2','Alicante APC Tarifa 2 - nocturna, sábados y festivos','2025-12-30',null,225,615,1000,152,3600,2848,null,
 jsonb_build_object('schedule','Según regulación del APC Alicante; Tarifa 2 nocturna, sábados y festivos','max_pickup_fee',735,'max_pickup_fee_over_8km',1165,'special_supplements',jsonb_build_object('special_dates',300)),
 'EUR','draft','https://dogv.gva.es/datos/2025/12/30/pdf/2025_52508_es.pdf','DOGV 10271/30.12.2025, Resolución 18/12/2025 tarifas urbanas APC Alicante',null,null,now(),now())
on conflict(jurisdiction_code,tariff_code,effective_from) do nothing;
