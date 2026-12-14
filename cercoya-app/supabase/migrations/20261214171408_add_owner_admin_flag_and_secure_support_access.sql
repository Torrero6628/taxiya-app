alter table public.profiles
  add column if not exists is_admin boolean not null default false;

-- The project had exactly one registered profile when this migration was applied.
-- Promote the existing owner/test account without changing its passenger role.
update public.profiles
set is_admin = true
where id = (select id from public.profiles limit 1)
  and (select count(*) from public.profiles) = 1;

-- Administrative status is server-controlled and cannot be changed through the Data API.
revoke insert (is_admin), update (is_admin) on public.profiles from anon, authenticated;

drop policy if exists "Support senders and admins can read requests" on public.support_requests;
create policy "Support senders and admins can read requests"
on public.support_requests for select to authenticated
using (
  (select auth.uid()) = sender_id
  or exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.is_admin is true
  )
);

drop policy if exists "Admins can update support requests" on public.support_requests;
create policy "Admins can update support requests"
on public.support_requests for update to authenticated
using (
  exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.is_admin is true)
)
with check (
  exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.is_admin is true)
);

drop policy if exists "Trip participants and admins can read ratings" on public.trip_ratings;
create policy "Trip participants and admins can read ratings"
on public.trip_ratings for select to authenticated
using (
  (select auth.uid()) = passenger_id
  or (select auth.uid()) = driver_id
  or exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.is_admin is true
  )
);

comment on column public.profiles.is_admin is
  'Server-controlled administrator flag. Not writable through the public Data API.';
