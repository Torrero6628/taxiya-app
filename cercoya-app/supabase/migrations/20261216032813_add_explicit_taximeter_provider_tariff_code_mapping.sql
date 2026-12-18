-- Exported from the live Supabase project (applied directly, not previously in GitHub).
-- Explicit mapping from the code programmed in a physical taximeter to the approved TAXIYA tariff.
-- A code is never inferred from T1/T2 labels: the installer/admin must enter the exact device code.
create table if not exists public.taximeter_device_tariff_codes (
  device_id uuid not null references public.taximeter_devices(id) on delete cascade,
  tariff_id uuid not null,
  provider_tariff_code text not null,
  normalized_code text generated always as (upper(btrim(provider_tariff_code))) stored,
  assigned_at timestamptz not null default now(),
  primary key (device_id, tariff_id),
  constraint taximeter_device_tariff_codes_assignment_fk
    foreign key (device_id, tariff_id)
    references public.taximeter_device_tariffs(device_id, tariff_id) on delete cascade,
  constraint taximeter_device_tariff_codes_format_check
    check (provider_tariff_code = btrim(provider_tariff_code)
      and length(provider_tariff_code) between 1 and 32
      and provider_tariff_code ~ '^[A-Za-z0-9._-]+$')
);
create unique index if not exists taximeter_device_tariff_codes_device_code_uq
  on public.taximeter_device_tariff_codes(device_id, normalized_code);

alter table public.taximeter_device_tariff_codes enable row level security;
alter table public.taximeter_device_tariff_codes force row level security;
revoke all on public.taximeter_device_tariff_codes from public, anon, authenticated;
grant select, insert, update, delete on public.taximeter_device_tariff_codes to service_role;

create or replace function public.set_taximeter_device_tariff_codes(
  p_device_id uuid, p_codes jsonb
) returns integer
language plpgsql security definer set search_path to ''
as $function$
declare assigned_count integer; code_count integer; inserted_count integer;
begin
  if p_device_id is null or jsonb_typeof(p_codes) <> 'array'
     or jsonb_array_length(p_codes) < 1 or jsonb_array_length(p_codes) > 30 then
    raise exception 'A valid device and complete tariff-code mapping are required';
  end if;
  select count(*) into assigned_count
    from public.taximeter_device_tariffs where device_id = p_device_id;
  select count(*) into code_count
    from jsonb_to_recordset(p_codes) as x(tariff_id uuid, provider_tariff_code text);
  if assigned_count = 0 or code_count <> assigned_count then
    raise exception 'Every assigned tariff must have exactly one device tariff code';
  end if;
  if exists (
    select 1 from jsonb_to_recordset(p_codes) as x(tariff_id uuid, provider_tariff_code text)
    where x.tariff_id is null or x.provider_tariff_code is null
      or x.provider_tariff_code <> btrim(x.provider_tariff_code)
      or length(x.provider_tariff_code) not between 1 and 32
      or x.provider_tariff_code !~ '^[A-Za-z0-9._-]+$'
  ) then raise exception 'Invalid device tariff code'; end if;
  if (select count(distinct upper(btrim(x.provider_tariff_code)))
      from jsonb_to_recordset(p_codes) as x(tariff_id uuid, provider_tariff_code text)) <> code_count then
    raise exception 'Device tariff codes must be unique'; end if;
  if (select count(distinct x.tariff_id)
      from jsonb_to_recordset(p_codes) as x(tariff_id uuid, provider_tariff_code text)) <> code_count then
    raise exception 'Each tariff must be mapped exactly once'; end if;
  if exists (
    select 1 from jsonb_to_recordset(p_codes) as x(tariff_id uuid, provider_tariff_code text)
    where not exists (select 1 from public.taximeter_device_tariffs a
      where a.device_id=p_device_id and a.tariff_id=x.tariff_id)
  ) then raise exception 'Mapped tariff is not assigned to this device'; end if;

  delete from public.taximeter_device_tariff_codes where device_id=p_device_id;
  insert into public.taximeter_device_tariff_codes(device_id,tariff_id,provider_tariff_code)
    select p_device_id,x.tariff_id,x.provider_tariff_code
    from jsonb_to_recordset(p_codes) as x(tariff_id uuid, provider_tariff_code text);
  get diagnostics inserted_count = row_count;
  return inserted_count;
end;
$function$;
revoke all on function public.set_taximeter_device_tariff_codes(uuid,jsonb) from public, anon, authenticated;
grant execute on function public.set_taximeter_device_tariff_codes(uuid,jsonb) to service_role;
