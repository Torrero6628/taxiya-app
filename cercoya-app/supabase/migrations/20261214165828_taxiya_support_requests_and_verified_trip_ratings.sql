-- Exported from the live Supabase project (applied directly, not previously in GitHub).

-- TAXIYA: passenger/driver support inbox and verified post-trip ratings.
create table if not exists public.support_requests (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null default auth.uid() references public.profiles(id) on delete restrict,
  sender_role text not null check (sender_role in ('passenger','driver')),
  category text not null check (category in ('question','complaint','suggestion','technical')),
  subject text not null check (char_length(trim(subject)) between 3 and 120),
  message text not null check (char_length(trim(message)) between 10 and 4000),
  status text not null default 'pending' check (status in ('pending','in_review','resolved','closed')),
  admin_response text check (admin_response is null or char_length(admin_response) <= 4000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  resolved_at timestamptz
);

create index if not exists support_requests_sender_created_idx
  on public.support_requests(sender_id, created_at desc);
create index if not exists support_requests_status_created_idx
  on public.support_requests(status, created_at desc);

create or replace function public.taxiya_validate_support_request()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  actual_role text;
begin
  if auth.uid() is null or new.sender_id <> auth.uid() then
    raise exception 'Authentication required';
  end if;
  select p.role into actual_role
  from public.profiles p
  where p.id = auth.uid();
  if actual_role not in ('passenger','driver') then
    raise exception 'Only passengers and drivers may contact support';
  end if;
  new.sender_role := actual_role;
  new.status := 'pending';
  new.admin_response := null;
  new.resolved_at := null;
  return new;
end;
$$;

create or replace function public.taxiya_touch_support_request()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at := now();
  if new.status in ('resolved','closed') and old.status not in ('resolved','closed') then
    new.resolved_at := now();
  elsif new.status not in ('resolved','closed') then
    new.resolved_at := null;
  end if;
  return new;
end;
$$;

drop trigger if exists taxiya_support_request_validate on public.support_requests;
create trigger taxiya_support_request_validate
before insert on public.support_requests
for each row execute function public.taxiya_validate_support_request();

drop trigger if exists taxiya_support_request_touch on public.support_requests;
create trigger taxiya_support_request_touch
before update on public.support_requests
for each row execute function public.taxiya_touch_support_request();

alter table public.support_requests enable row level security;

drop policy if exists "Support senders can create own requests" on public.support_requests;
create policy "Support senders can create own requests"
on public.support_requests for insert to authenticated
with check (
  (select auth.uid()) = sender_id
  and sender_role in ('passenger','driver')
);

drop policy if exists "Support senders and admins can read requests" on public.support_requests;
create policy "Support senders and admins can read requests"
on public.support_requests for select to authenticated
using (
  (select auth.uid()) = sender_id
  or exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role = 'admin'
  )
);

drop policy if exists "Admins can update support requests" on public.support_requests;
create policy "Admins can update support requests"
on public.support_requests for update to authenticated
using (
  exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'admin')
)
with check (
  exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'admin')
);

grant select, insert on public.support_requests to authenticated;
grant update (status, admin_response) on public.support_requests to authenticated;
revoke all on function public.taxiya_validate_support_request() from public, anon, authenticated;
revoke all on function public.taxiya_touch_support_request() from public, anon, authenticated;

create table if not exists public.trip_ratings (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null unique references public.trips(id) on delete restrict,
  passenger_id uuid not null references public.profiles(id) on delete restrict,
  driver_id uuid not null references public.profiles(id) on delete restrict,
  stars smallint not null check (stars between 1 and 5),
  comment text check (comment is null or char_length(comment) <= 1000),
  created_at timestamptz not null default now()
);

create index if not exists trip_ratings_driver_created_idx
  on public.trip_ratings(driver_id, created_at desc);
create index if not exists trip_ratings_passenger_created_idx
  on public.trip_ratings(passenger_id, created_at desc);

create or replace function public.taxiya_validate_trip_rating()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  trip_passenger uuid;
  trip_driver uuid;
  trip_status text;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;
  select t.passenger_id, t.assigned_driver_id, t.status
    into trip_passenger, trip_driver, trip_status
  from public.trips t
  where t.id = new.trip_id;
  if not found or trip_passenger <> auth.uid() then
    raise exception 'Only the passenger on this trip may rate it';
  end if;
  if trip_status <> 'completed' or trip_driver is null then
    raise exception 'Only completed trips with an assigned driver may be rated';
  end if;
  new.passenger_id := trip_passenger;
  new.driver_id := trip_driver;
  return new;
end;
$$;

drop trigger if exists taxiya_trip_rating_validate on public.trip_ratings;
create trigger taxiya_trip_rating_validate
before insert on public.trip_ratings
for each row execute function public.taxiya_validate_trip_rating();

alter table public.trip_ratings enable row level security;

drop policy if exists "Trip participants and admins can read ratings" on public.trip_ratings;
create policy "Trip participants and admins can read ratings"
on public.trip_ratings for select to authenticated
using (
  (select auth.uid()) = passenger_id
  or (select auth.uid()) = driver_id
  or exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role = 'admin'
  )
);

drop policy if exists "Passenger can rate own completed trip once" on public.trip_ratings;
create policy "Passenger can rate own completed trip once"
on public.trip_ratings for insert to authenticated
with check (
  (select auth.uid()) = passenger_id
  and exists (
    select 1 from public.trips t
    where t.id = trip_id
      and t.passenger_id = (select auth.uid())
      and t.assigned_driver_id = driver_id
      and t.status = 'completed'
  )
);

grant select, insert on public.trip_ratings to authenticated;
revoke all on function public.taxiya_validate_trip_rating() from public, anon, authenticated;

comment on table public.support_requests is
  'Private TAXIYA passenger/driver support inbox. Senders can read only their own requests; admins can read and respond.';
comment on table public.trip_ratings is
  'One 1-5 star rating per completed trip, derived from the trip passenger and assigned driver.';
