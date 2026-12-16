alter table public.trips
  add column if not exists scheduled_pickup_at timestamptz;

comment on column public.trips.scheduled_pickup_at is
  'Optional passenger-selected pickup date and time. NULL means request pickup as soon as possible.';

create index if not exists trips_scheduled_pickup_at_pending_idx
  on public.trips (scheduled_pickup_at)
  where scheduled_pickup_at is not null and status in ('pending','requested','searching');
