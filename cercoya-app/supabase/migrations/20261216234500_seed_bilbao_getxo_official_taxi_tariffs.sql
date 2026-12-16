-- Euskadi 2026 municipal taxi tariffs from BOPV 244/18.12.2025, resolution 3 Dec 2025.
-- Bilbao and Getxo are distinct municipalities and tariff schedules; no province-wide default is inferred.
insert into public.taxi_meter_tariffs(
 jurisdiction_type,jurisdiction_code,jurisdiction_name,province,tariff_code,tariff_name,
 effective_from,effective_to,start_fare_cents,minimum_fare_cents,
 distance_unit_meters,distance_unit_fare_cents,time_unit_seconds,time_unit_fare_cents,
 waiting_minute_fare_cents,extras_cents,currency,status,official_source_url,official_source_title,
 verified_at,verified_by,created_at,updated_at
) values
('municipality','48020','Bilbao','Bizkaia','BIL-T1','Bilbao tarifa 1 - laborables 07:00-22:00','2026-01-01',null,0,500,1000,95,3600,2250,null,
 jsonb_build_object('schedule','Laborables 07:00-22:00','minimum_includes_meters',1550),
 'EUR','draft','https://www.euskadi.eus/bopv2/datos/2025/12/2505418a.pdf','BOPV 244/18.12.2025, Resolución 3/12/2025, tarifas taxi Bilbao 2026, apartado 12',null,null,now(),now()),
('municipality','48020','Bilbao','Bizkaia','BIL-T2','Bilbao tarifa 2 - nocturna, sábados, domingos y festivos','2026-01-01',null,0,575,1000,115,3600,2850,null,
 jsonb_build_object('schedule','Sábados, domingos y festivos; laborables 22:00-07:00; días laborables de Semana Grande y 24/31 diciembre','minimum_includes_meters',1550),
 'EUR','draft','https://www.euskadi.eus/bopv2/datos/2025/12/2505418a.pdf','BOPV 244/18.12.2025, Resolución 3/12/2025, tarifas taxi Bilbao 2026, apartado 12',null,null,now(),now()),
('municipality','48020','Bilbao','Bizkaia','BIL-T3','Bilbao tarifa 3 - viernes, sábados y vísperas especiales 22:00-07:00','2026-01-01',null,0,630,1000,118,3600,2950,null,
 jsonb_build_object('schedule','Viernes, sábados y vísperas de festivos y fiestas patronales 22:00-07:00; exclusiones de vísperas indicadas en resolución','minimum_includes_meters',1550),
 'EUR','draft','https://www.euskadi.eus/bopv2/datos/2025/12/2505418a.pdf','BOPV 244/18.12.2025, Resolución 3/12/2025, tarifas taxi Bilbao 2026, apartado 12',null,null,now(),now()),
('municipality','48044','Getxo','Bizkaia','GET-T1','Getxo tarifa 1 - laborables 07:00-22:00','2026-01-01',null,0,684,1000,147,3600,2003,null,
 jsonb_build_object('schedule','Laborables 07:00-22:00','minimum_includes_meters',1500),
 'EUR','draft','https://www.euskadi.eus/bopv2/datos/2025/12/2505418a.pdf','BOPV 244/18.12.2025, Resolución 3/12/2025, tarifas taxi Getxo 2026, apartado 11',null,null,now(),now()),
('municipality','48044','Getxo','Bizkaia','GET-T2','Getxo tarifa 2 - nocturna, sábados desde 13:00, domingos y festivos','2026-01-01',null,0,746,1000,161,3600,2828,null,
 jsonb_build_object('schedule','Laborables 22:00-07:00; sábados desde 13:00; domingos y festivos','minimum_includes_meters',1500),
 'EUR','draft','https://www.euskadi.eus/bopv2/datos/2025/12/2505418a.pdf','BOPV 244/18.12.2025, Resolución 3/12/2025, tarifas taxi Getxo 2026, apartado 11',null,null,now(),now())
on conflict(jurisdiction_code,tariff_code,effective_from) do nothing;
