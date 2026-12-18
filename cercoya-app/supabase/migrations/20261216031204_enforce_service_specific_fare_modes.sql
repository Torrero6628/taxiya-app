-- Exported from the live Supabase project (applied directly, not previously in GitHub).

alter table public.trips
  add constraint trips_service_fare_mode_match
  check (
    (service_type = 'taxi' and fare_calculation_mode = 'taximeter')
    or (service_type = 'vtc' and fare_calculation_mode = 'fixed_quote')
  );
