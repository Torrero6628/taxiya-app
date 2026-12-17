-- TAXIYA-APP: a passenger must rate (1-5 stars) a completed trip before requesting the next one.
-- Applies only to trips completed after the rule started, so older history never locks anyone out.

create or replace function public.has_unrated_trip(p_passenger_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
      from public.trips t
     where t.passenger_id = p_passenger_id
       and t.status = 'completed'
       and t.assigned_driver_id is not null
       and t.completed_at >= timestamptz '2026-12-17 00:00:00+01'
       and not exists (select 1 from public.trip_ratings r where r.trip_id = t.id)
  );
$$;

revoke all on function public.has_unrated_trip(uuid) from public, anon, authenticated;
grant execute on function public.has_unrated_trip(uuid) to service_role;

-- Hard backstop: even a direct insert cannot create a new trip while a rating is pending.
create or replace function public.taxiya_block_trip_until_rated()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if public.has_unrated_trip(new.passenger_id) then
    raise exception 'RATING_REQUIRED: rate your previous trip (1-5 stars) before requesting a new one'
      using errcode = 'P0001';
  end if;
  return new;
end;
$$;

revoke all on function public.taxiya_block_trip_until_rated() from public, anon, authenticated;

drop trigger if exists taxiya_trip_requires_rating on public.trips;
create trigger taxiya_trip_requires_rating
before insert on public.trips
for each row execute function public.taxiya_block_trip_until_rated();

comment on function public.has_unrated_trip(uuid) is
  'True when the passenger has a completed trip without a 1-5 star rating. New trips are blocked until it is rated.';
