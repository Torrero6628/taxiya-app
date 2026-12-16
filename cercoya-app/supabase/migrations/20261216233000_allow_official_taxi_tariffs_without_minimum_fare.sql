-- Some official Spanish taxi tariff sheets do not define a minimum fare.
-- NULL represents "not specified by the authority"; never infer a minimum.
alter table public.taxi_meter_tariffs
  drop constraint if exists taxi_meter_tariffs_check1;

alter table public.taxi_meter_tariffs
  add constraint taxi_meter_tariffs_check1 check (
    status <> 'active' or (
      start_fare_cents is not null
      and distance_unit_meters is not null
      and distance_unit_fare_cents is not null
      and time_unit_seconds is not null
      and time_unit_fare_cents is not null
      and official_source_url is not null
      and length(trim(official_source_url)) > 8
      and official_source_title is not null
      and length(trim(official_source_title)) > 2
      and verified_at is not null
      and verified_by is not null
    )
  );

comment on column public.taxi_meter_tariffs.minimum_fare_cents is
  'Optional. NULL means the official tariff publication does not define a minimum fare; do not infer one.';
