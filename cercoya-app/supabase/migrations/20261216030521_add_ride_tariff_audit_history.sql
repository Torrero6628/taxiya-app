-- Exported from the live Supabase project (applied directly, not previously in GitHub).
create schema if not exists private;
create table if not exists public.ride_tariff_audit_log (
  id uuid primary key default gen_random_uuid(),
  province text not null,
  operation text not null check (operation in ('INSERT','UPDATE')),
  actor_id uuid references auth.users(id) on delete set null,
  changed_at timestamptz not null default now(),
  old_values jsonb,
  new_values jsonb not null
);
alter table public.ride_tariff_audit_log enable row level security;
alter table public.ride_tariff_audit_log force row level security;
revoke all on table public.ride_tariff_audit_log from public, anon, authenticated;
grant select, insert on table public.ride_tariff_audit_log to service_role;
create or replace function private.log_ride_tariff_change()
returns trigger
language plpgsql
security invoker
set search_path = pg_catalog, public, private, auth
as $$
begin
  insert into public.ride_tariff_audit_log (
    province, operation, actor_id, old_values, new_values
  ) values (
    new.province,
    tg_op,
    coalesce(new.updated_by, auth.uid()),
    case when tg_op = 'UPDATE' then to_jsonb(old) else null end,
    to_jsonb(new)
  );
  return new;
end;
$$;
revoke all on function private.log_ride_tariff_change() from public, anon, authenticated;
drop trigger if exists ride_tariff_audit_after_write on public.ride_tariff_settings;
create trigger ride_tariff_audit_after_write
after insert or update on public.ride_tariff_settings
for each row execute function private.log_ride_tariff_change();
