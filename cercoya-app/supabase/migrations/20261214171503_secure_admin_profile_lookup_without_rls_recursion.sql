-- Exported from the live Supabase project (applied directly, not previously in GitHub).

create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create or replace function private.taxiya_is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
    select p.is_admin
    from public.profiles p
    where p.id = (select auth.uid())
  ), false);
$$;

revoke all on function private.taxiya_is_admin() from public, anon;
grant execute on function private.taxiya_is_admin() to authenticated;

drop policy if exists "Users can read own profile and admins can read profiles" on public.profiles;
create policy "Users can read own profile and admins can read profiles"
on public.profiles for select to authenticated
using (
  (select auth.uid()) = id
  or (select private.taxiya_is_admin())
);
