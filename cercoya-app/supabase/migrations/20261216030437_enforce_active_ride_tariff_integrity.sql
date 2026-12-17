-- Exported from the live Supabase project (applied directly, not previously in GitHub).
alter table public.ride_tariff_settings
  add constraint ride_tariff_active_complete
  check (
    not is_active
    or (
      base_fare_cents is not null and base_fare_cents >= 0
      and per_km_cents is not null and per_km_cents >= 0
      and per_minute_cents is not null and per_minute_cents >= 0
      and minimum_fare_cents is not null and minimum_fare_cents > 0
      and category_multipliers ?& array['standard','estate','minivan','premium','wheelchair_accessible']
      and case when jsonb_typeof(category_multipliers->'standard')='number' then (category_multipliers->>'standard')::numeric = 1 else false end
      and case when jsonb_typeof(category_multipliers->'estate')='number' then (category_multipliers->>'estate')::numeric between 1 and 5 else false end
      and case when jsonb_typeof(category_multipliers->'minivan')='number' then (category_multipliers->>'minivan')::numeric between 1 and 5 else false end
      and case when jsonb_typeof(category_multipliers->'premium')='number' then (category_multipliers->>'premium')::numeric between 1 and 5 else false end
      and case when jsonb_typeof(category_multipliers->'wheelchair_accessible')='number' then (category_multipliers->>'wheelchair_accessible')::numeric between 1 and 5 else false end
      and jsonb_typeof(extra_fees_cents)='object'
    )
  );
alter table public.ride_tariff_settings force row level security;
revoke all on table public.ride_tariff_settings from anon, authenticated;
