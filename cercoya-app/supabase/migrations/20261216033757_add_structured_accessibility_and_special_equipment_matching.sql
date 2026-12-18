-- Exported from the live Supabase project (applied directly, not previously in GitHub).
alter table public.trips
  add column if not exists requires_wheelchair_access boolean not null default false,
  add column if not exists requires_foldable_wheelchair_storage boolean not null default false,
  add column if not exists requires_child_stroller boolean not null default false,
  add column if not exists requires_bicycle_transport boolean not null default false,
  add column if not exists requires_sports_equipment_transport boolean not null default false;

alter table public.vehicles
  add column if not exists wheelchair_accessible boolean not null default false,
  add column if not exists wheelchair_ramp_or_lift boolean not null default false,
  add column if not exists wheelchair_securement_space boolean not null default false,
  add column if not exists foldable_wheelchair_storage boolean not null default false,
  add column if not exists child_stroller_capacity integer not null default 0,
  add column if not exists bicycle_capacity integer not null default 0,
  add column if not exists sports_equipment_capacity integer not null default 0;

do $$
begin
  if not exists (select 1 from pg_constraint where conrelid='public.vehicles'::regclass and conname='vehicles_child_stroller_capacity_range') then
    alter table public.vehicles add constraint vehicles_child_stroller_capacity_range check (child_stroller_capacity between 0 and 4);
  end if;
  if not exists (select 1 from pg_constraint where conrelid='public.vehicles'::regclass and conname='vehicles_bicycle_capacity_range') then
    alter table public.vehicles add constraint vehicles_bicycle_capacity_range check (bicycle_capacity between 0 and 6);
  end if;
  if not exists (select 1 from pg_constraint where conrelid='public.vehicles'::regclass and conname='vehicles_sports_equipment_capacity_range') then
    alter table public.vehicles add constraint vehicles_sports_equipment_capacity_range check (sports_equipment_capacity between 0 and 8);
  end if;
  if not exists (select 1 from pg_constraint where conrelid='public.trips'::regclass and conname='trips_wheelchair_storage_requires_access') then
    alter table public.trips add constraint trips_wheelchair_storage_requires_access check (not requires_foldable_wheelchair_storage or requires_wheelchair_access);
  end if;
end $$;

create or replace function private.vehicle_matches_trip(v public.vehicles, t public.trips)
returns boolean
language sql
immutable
set search_path = ''
as $function$
  select v.vehicle_category is not null
    and t.vehicle_category is not null
    and v.vehicle_category = t.vehicle_category
    and v.passenger_capacity is not null and v.passenger_capacity >= t.passenger_count
    and v.suitcase_capacity is not null and v.suitcase_capacity >= t.suitcase_count
    and v.hand_luggage_capacity is not null and v.hand_luggage_capacity >= t.hand_luggage_count
    and v.extra_luggage_capacity is not null and v.extra_luggage_capacity >= t.extra_luggage_count
    and (not t.has_pet or v.accepts_pets)
    and (t.child_seat_type = 'none' or t.child_seat_type = any(v.child_seat_types))
    and (not t.requires_wheelchair_access or (v.wheelchair_accessible and v.wheelchair_ramp_or_lift and v.wheelchair_securement_space))
    and (not t.requires_foldable_wheelchair_storage or v.foldable_wheelchair_storage)
    and (not t.requires_child_stroller or v.child_stroller_capacity >= 1)
    and (not t.requires_bicycle_transport or v.bicycle_capacity >= 1)
    and (not t.requires_sports_equipment_transport or v.sports_equipment_capacity >= 1);
$function$;

comment on column public.trips.requires_wheelchair_access is 'Passenger needs a wheelchair-accessible vehicle with ramp/lift and securement space.';
comment on column public.trips.requires_foldable_wheelchair_storage is 'Passenger also needs storage for a folded wheelchair.';
comment on column public.trips.requires_child_stroller is 'Passenger needs space for at least one child stroller.';
comment on column public.trips.requires_bicycle_transport is 'Passenger needs transport space for at least one bicycle.';
comment on column public.trips.requires_sports_equipment_transport is 'Passenger needs dedicated capacity for bulky sports equipment.';
comment on column public.vehicles.wheelchair_accessible is 'Vehicle is approved/configured for wheelchair-accessible passenger transport.';
comment on column public.vehicles.wheelchair_ramp_or_lift is 'Vehicle has a wheelchair ramp or lift.';
comment on column public.vehicles.wheelchair_securement_space is 'Vehicle has wheelchair securement/anchoring space.';
