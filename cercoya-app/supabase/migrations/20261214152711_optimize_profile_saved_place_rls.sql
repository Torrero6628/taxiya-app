-- Exported from the live Supabase project (applied directly, not previously in GitHub).
-- Keep the existing ownership and passenger-role checks while evaluating auth.uid()
-- once per statement instead of once per candidate row.
drop policy if exists "Users can update their own basic profile" on public.profiles;
create policy "Users can update their own basic profile"
  on public.profiles
  for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

drop policy if exists "Passengers can read their saved places" on public.passenger_saved_places;
create policy "Passengers can read their saved places"
  on public.passenger_saved_places
  for select
  to authenticated
  using ((select auth.uid()) = passenger_id);

drop policy if exists "Passengers can add their saved places" on public.passenger_saved_places;
create policy "Passengers can add their saved places"
  on public.passenger_saved_places
  for insert
  to authenticated
  with check (
    (select auth.uid()) = passenger_id
    and exists (
      select 1
      from public.profiles p
      where p.id = (select auth.uid())
        and p.role = 'passenger'
    )
  );

drop policy if exists "Passengers can delete their saved places" on public.passenger_saved_places;
create policy "Passengers can delete their saved places"
  on public.passenger_saved_places
  for delete
  to authenticated
  using (
    (select auth.uid()) = passenger_id
    and exists (
      select 1
      from public.profiles p
      where p.id = (select auth.uid())
        and p.role = 'passenger'
    )
  );
