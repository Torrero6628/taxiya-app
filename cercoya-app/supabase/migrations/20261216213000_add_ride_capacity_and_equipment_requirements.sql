-- Store passenger capacity and vehicle-equipment requirements on each trip.
alter table public.trips
  add column if not exists passenger_count integer not null default 1,
  add column if not exists suitcase_count integer not null default 0,
  add column if not exists hand_luggage_count integer not null default 0,
  add column if not exists has_pet boolean not null default false,
  add column if not exists child_seat_type text not null default 'none',
  add column if not exists extra_luggage_count integer not null default 0,
  add column if not exists special_requirements text;

do $$
begin
  if not exists (select 1 from pg_constraint where conrelid='public.trips'::regclass and conname='trips_passenger_count_range') then
    alter table public.trips add constraint trips_passenger_count_range check (passenger_count between 1 and 8);
  end if;
  if not exists (select 1 from pg_constraint where conrelid='public.trips'::regclass and conname='trips_suitcase_count_range') then
    alter table public.trips add constraint trips_suitcase_count_range check (suitcase_count between 0 and 12);
  end if;
  if not exists (select 1 from pg_constraint where conrelid='public.trips'::regclass and conname='trips_hand_luggage_count_range') then
    alter table public.trips add constraint trips_hand_luggage_count_range check (hand_luggage_count between 0 and 12);
  end if;
  if not exists (select 1 from pg_constraint where conrelid='public.trips'::regclass and conname='trips_extra_luggage_count_range') then
    alter table public.trips add constraint trips_extra_luggage_count_range check (extra_luggage_count between 0 and 12);
  end if;
  if not exists (select 1 from pg_constraint where conrelid='public.trips'::regclass and conname='trips_child_seat_type_valid') then
    alter table public.trips add constraint trips_child_seat_type_valid check (child_seat_type in ('none','infant','child','booster'));
  end if;
  if not exists (select 1 from pg_constraint where conrelid='public.trips'::regclass and conname='trips_special_requirements_length') then
    alter table public.trips add constraint trips_special_requirements_length check (special_requirements is null or char_length(special_requirements) <= 500);
  end if;
end $$;

comment on column public.trips.passenger_count is 'Passenger count used for vehicle capacity matching.';
comment on column public.trips.suitcase_count is 'Number of standard suitcases.';
comment on column public.trips.hand_luggage_count is 'Number of hand luggage items.';
comment on column public.trips.has_pet is 'Whether a pet is travelling.';
comment on column public.trips.child_seat_type is 'Required child restraint type.';
comment on column public.trips.extra_luggage_count is 'Number of oversized luggage items.';
comment on column public.trips.special_requirements is 'Short passenger instructions for vehicle suitability.';