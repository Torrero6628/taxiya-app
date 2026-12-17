-- Exported from the live Supabase project (applied directly, not previously in GitHub).

drop policy if exists "Users can read their own profile" on public.profiles;
create policy "Users can read own profile and admins can read profiles"
on public.profiles for select to authenticated
using (
  (select auth.uid()) = id
  or exists (
    select 1 from public.profiles admin_profile
    where admin_profile.id = (select auth.uid()) and admin_profile.is_admin is true
  )
);
