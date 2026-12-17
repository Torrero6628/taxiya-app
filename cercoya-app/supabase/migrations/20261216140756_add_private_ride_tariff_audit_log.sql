-- Exported from the live Supabase project (applied directly, not previously in GitHub).

create schema if not exists private;

create table if not exists private.ride_tariff_change_log (
  id bigint generated always as identity primary key,
  province text not null,
  operation text not null check (operation in ('INSERT','UPDATE','DELETE')),
  changed_at timestamptz not null default now(),
  changed_by uuid,
  old_values jsonb,
  new_values jsonb
);

alter table private.ride_tariff_change_log enable row level security;
revoke all on private.ride_tariff_change_log from public, anon, authenticated;
revoke all on sequence private.ride_tariff_change_log_id_seq from public, anon, authenticated;

create or replace function private.capture_ride_tariff_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid;
  province_value text;
begin
  if TG_OP = 'DELETE' then
    actor := coalesce(auth.uid(), OLD.updated_by);
    province_value := OLD.province;
    insert into private.ride_tariff_change_log(province, operation, changed_by, old_values)
    values (province_value, TG_OP, actor, to_jsonb(OLD));
    return OLD;
  elsif TG_OP = 'UPDATE' then
    actor := coalesce(auth.uid(), NEW.updated_by, OLD.updated_by);
    province_value := NEW.province;
    insert into private.ride_tariff_change_log(province, operation, changed_by, old_values, new_values)
    values (province_value, TG_OP, actor, to_jsonb(OLD), to_jsonb(NEW));
    return NEW;
  else
    actor := coalesce(auth.uid(), NEW.updated_by);
    province_value := NEW.province;
    insert into private.ride_tariff_change_log(province, operation, changed_by, new_values)
    values (province_value, TG_OP, actor, to_jsonb(NEW));
    return NEW;
  end if;
end;
$$;

revoke all on function private.capture_ride_tariff_change() from public, anon, authenticated;

drop trigger if exists ride_tariff_change_audit on public.ride_tariff_settings;
create trigger ride_tariff_change_audit
after insert or update or delete on public.ride_tariff_settings
for each row execute function private.capture_ride_tariff_change();
