-- Exported from the live Supabase project (applied directly, not previously in GitHub).

insert into public.taxi_meter_tariffs(
 jurisdiction_type,jurisdiction_code,jurisdiction_name,province,tariff_code,tariff_name,
 effective_from,effective_to,start_fare_cents,minimum_fare_cents,
 distance_unit_meters,distance_unit_fare_cents,time_unit_seconds,time_unit_fare_cents,
 waiting_minute_fare_cents,extras_cents,currency,status,official_source_url,official_source_title,
 verified_at,verified_by,created_at,updated_at
) values
('municipality','03014','Alicante','Alicante','ALC-T1','Alicante APC Tarifa 1 - diurna',date '2025-12-30',null,220,475,1000,135,3600,2444,null,
 jsonb_build_object('schedule','Según regulación del APC Alicante; Tarifa 1 diurna','max_pickup_fee',735,'max_pickup_fee_over_8km',1165),
 'EUR','draft','https://dogv.gva.es/datos/2025/12/30/pdf/2025_52508_es.pdf','DOGV 10271/30.12.2025, Resolución 18/12/2025 tarifas urbanas APC Alicante',null,null,now(),now()),
('municipality','03014','Alicante','Alicante','ALC-T2','Alicante APC Tarifa 2 - nocturna, sábados y festivos',date '2025-12-30',null,225,615,1000,152,3600,2848,null,
 jsonb_build_object('schedule','Según regulación del APC Alicante; Tarifa 2 nocturna, sábados y festivos','max_pickup_fee',735,'max_pickup_fee_over_8km',1165,'special_supplements',jsonb_build_object('special_dates',300)),
 'EUR','draft','https://dogv.gva.es/datos/2025/12/30/pdf/2025_52508_es.pdf','DOGV 10271/30.12.2025, Resolución 18/12/2025 tarifas urbanas APC Alicante',null,null,now(),now())
on conflict(jurisdiction_code,tariff_code,effective_from) do nothing;
