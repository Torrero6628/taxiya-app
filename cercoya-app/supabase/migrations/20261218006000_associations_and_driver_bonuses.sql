-- TAXIYA: taxi associations (share of the commission) and driver bonuses (owner decision, 2026-12-18).
-- * Association share: 1% of the fare of every trip by one of its member drivers, taken out of
--   TAXIYA's 5% (the driver still pays exactly 5%). Recorded per trip; paid out by TAXIYA monthly.
-- * Welcome bonus: credit on the commission balance when a driver's first vehicle is approved.
-- * Referral bonus: credit for both drivers once the invited driver completes N trips.
-- * Bonuses are balance credits (free trips), never cash. Amounts live in private.taxiya_settings.

-- 1. Settings ------------------------------------------------------------------------
insert into private.taxiya_settings (key, value) values
  ('welcome_bonus_cents', '1500'),
  ('referral_bonus_cents', '1000'),
  ('referral_min_trips', '20')
on conflict (key) do nothing;

create or replace function private.setting_int(p_key text, p_default integer)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select nullif(s.value, '')::integer from private.taxiya_settings s where s.key = p_key), p_default);
$$;
revoke all on function private.setting_int(text, integer) from public, anon, authenticated;

-- 2. Bonus entries in the commission ledger ----------------------------------------------
alter table public.driver_commission_ledger add column if not exists bonus_key text;
create unique index if not exists driver_commission_ledger_bonus_key_idx
  on public.driver_commission_ledger (bonus_key) where bonus_key is not null;

do $$
declare c record;
begin
  for c in
    select conname from pg_constraint
     where conrelid = 'public.driver_commission_ledger'::regclass and contype = 'c'
       and (pg_get_constraintdef(oid) like '%kind%')
  loop
    execute format('alter table public.driver_commission_ledger drop constraint %I', c.conname);
  end loop;
end $$;

alter table public.driver_commission_ledger add constraint driver_commission_ledger_kind_check
  check (kind in ('topup', 'commission', 'adjustment', 'bonus'));
alter table public.driver_commission_ledger add constraint driver_commission_ledger_shape_check
  check ((kind = 'commission' and amount_cents < 0 and trip_id is not null and bonus_key is null)
      or (kind = 'topup' and amount_cents > 0 and topup_request_id is not null and bonus_key is null)
      or (kind = 'adjustment' and trip_id is null and bonus_key is null)
      or (kind = 'bonus' and amount_cents > 0 and trip_id is null and topup_request_id is null and bonus_key is not null));

create or replace function private.grant_driver_bonus(p_driver uuid, p_key text, p_cents integer, p_note text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_cents is null or p_cents <= 0 then return; end if;
  insert into public.driver_commission_ledger (driver_id, kind, amount_cents, bonus_key, note)
  values (p_driver, 'bonus', p_cents, p_key, p_note)
  on conflict (bonus_key) where bonus_key is not null do nothing;
end;
$$;
revoke all on function private.grant_driver_bonus(uuid, text, integer, text) from public, anon, authenticated;

-- 3. Welcome bonus: first approved vehicle ------------------------------------------------
create or replace function private.taxiya_welcome_bonus()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if private.in_car_payments() and new.verification_status = 'approved'
     and old.verification_status is distinct from 'approved' then
    perform private.grant_driver_bonus(new.driver_id, 'welcome:' || new.driver_id,
      private.setting_int('welcome_bonus_cents', 1500), 'TAXIYA welcome bonus');
  end if;
  return new;
end;
$$;
revoke all on function private.taxiya_welcome_bonus() from public, anon, authenticated;
drop trigger if exists taxiya_welcome_bonus on public.vehicles;
create trigger taxiya_welcome_bonus after update of verification_status on public.vehicles
  for each row execute function private.taxiya_welcome_bonus();

-- 4. Referrals -------------------------------------------------------------------------
create table if not exists public.driver_referral_codes (
  driver_id uuid primary key references public.profiles(id) on delete cascade,
  code text not null unique check (code ~ '^[A-Z0-9]{8}$'),
  created_at timestamptz not null default now()
);
alter table public.driver_referral_codes enable row level security;
drop policy if exists "Drivers read own referral code" on public.driver_referral_codes;
create policy "Drivers read own referral code" on public.driver_referral_codes
  for select to authenticated using (driver_id = (select auth.uid()));
revoke all on public.driver_referral_codes from anon, authenticated;
grant select on public.driver_referral_codes to authenticated;

create table if not exists public.driver_referrals (
  referred_id uuid primary key references public.profiles(id) on delete cascade,
  referrer_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  rewarded_at timestamptz,
  check (referred_id <> referrer_id)
);
create index if not exists driver_referrals_referrer_idx on public.driver_referrals (referrer_id);
alter table public.driver_referrals enable row level security;
drop policy if exists "Drivers read own referrals" on public.driver_referrals;
create policy "Drivers read own referrals" on public.driver_referrals
  for select to authenticated using (referrer_id = (select auth.uid()) or referred_id = (select auth.uid()));
revoke all on public.driver_referrals from anon, authenticated;
grant select on public.driver_referrals to authenticated;

create or replace function public.get_my_referral_code()
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare me uuid := auth.uid(); result text; attempt integer := 0;
begin
  if me is null or not exists (select 1 from public.profiles p where p.id = me and p.role = 'driver') then
    raise exception 'Driver profile required' using errcode = '42501';
  end if;
  select c.code into result from public.driver_referral_codes c where c.driver_id = me;
  while result is null and attempt < 5 loop
    attempt := attempt + 1;
    begin
      insert into public.driver_referral_codes (driver_id, code)
      values (me, upper(substr(md5(gen_random_uuid()::text), 1, 8)))
      returning code into result;
    exception when unique_violation then
      select c.code into result from public.driver_referral_codes c where c.driver_id = me;
    end;
  end loop;
  return result;
end;
$$;
revoke all on function public.get_my_referral_code() from public, anon, authenticated, service_role;
grant execute on function public.get_my_referral_code() to authenticated;

-- A new driver enters the code of the colleague who invited them (within 30 days, before any trip).
create or replace function public.claim_referral(p_code text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare me uuid := auth.uid(); inviter uuid;
begin
  if me is null or not exists (select 1 from public.profiles p where p.id = me and p.role = 'driver') then
    raise exception 'Driver profile required' using errcode = '42501';
  end if;
  select c.driver_id into inviter from public.driver_referral_codes c where c.code = upper(btrim(coalesce(p_code, '')));
  if inviter is null or inviter = me then return false; end if;
  if exists (select 1 from public.driver_referrals r where r.referred_id = me) then return false; end if;
  if exists (select 1 from public.driver_commission_ledger l where l.driver_id = me and l.kind = 'commission') then return false; end if;
  if (select p.created_at from public.profiles p where p.id = me) < now() - interval '30 days' then return false; end if;
  insert into public.driver_referrals (referred_id, referrer_id) values (me, inviter);
  return true;
end;
$$;
revoke all on function public.claim_referral(text) from public, anon, authenticated, service_role;
grant execute on function public.claim_referral(text) to authenticated;

create or replace function public.get_my_referral_stats()
returns table (invited integer, rewarded integer, bonus_cents integer, min_trips integer)
language sql
stable
security definer
set search_path = ''
as $$
  select (select count(*)::integer from public.driver_referrals r where r.referrer_id = auth.uid()),
         (select count(*)::integer from public.driver_referrals r where r.referrer_id = auth.uid() and r.rewarded_at is not null),
         private.setting_int('referral_bonus_cents', 1000),
         private.setting_int('referral_min_trips', 20);
$$;
revoke all on function public.get_my_referral_stats() from public, anon, authenticated, service_role;
grant execute on function public.get_my_referral_stats() to authenticated;

-- Reward both drivers once the invited one reaches the minimum number of trips.
create or replace function private.taxiya_referral_reward()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare ref public.driver_referrals%rowtype; done_trips integer; bonus integer;
begin
  if new.kind <> 'commission' then return new; end if;
  select * into ref from public.driver_referrals r where r.referred_id = new.driver_id and r.rewarded_at is null for update;
  if not found then return new; end if;
  select count(*) into done_trips from public.driver_commission_ledger l where l.driver_id = new.driver_id and l.kind = 'commission';
  if done_trips < private.setting_int('referral_min_trips', 20) then return new; end if;
  bonus := private.setting_int('referral_bonus_cents', 1000);
  perform private.grant_driver_bonus(ref.referrer_id, 'referral:' || ref.referred_id || ':inviter', bonus, 'Referral bonus: colleague invited');
  perform private.grant_driver_bonus(ref.referred_id, 'referral:' || ref.referred_id || ':invited', bonus, 'Referral bonus: joined by invitation');
  update public.driver_referrals set rewarded_at = now() where referred_id = ref.referred_id;
  return new;
end;
$$;
revoke all on function private.taxiya_referral_reward() from public, anon, authenticated;
drop trigger if exists taxiya_referral_reward on public.driver_commission_ledger;
create trigger taxiya_referral_reward after insert on public.driver_commission_ledger
  for each row execute function private.taxiya_referral_reward();

-- 5. Taxi associations ---------------------------------------------------------------------
create table if not exists public.taxi_associations (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (char_length(name) between 2 and 120),
  zone text check (zone is null or char_length(zone) <= 120),
  contact_name text check (contact_name is null or char_length(contact_name) <= 120),
  contact_phone text check (contact_phone is null or char_length(contact_phone) <= 40),
  share_bps integer not null default 100 check (share_bps between 0 and 500),
  active boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.taxi_associations enable row level security;
drop policy if exists "Members read own association" on public.taxi_associations;
revoke all on public.taxi_associations from anon, authenticated;

create table if not exists public.association_members (
  driver_id uuid primary key references public.profiles(id) on delete cascade,
  association_id uuid not null references public.taxi_associations(id) on delete restrict,
  joined_at timestamptz not null default now()
);
create index if not exists association_members_association_idx on public.association_members (association_id);
alter table public.association_members enable row level security;
drop policy if exists "Drivers read own membership" on public.association_members;
create policy "Drivers read own membership" on public.association_members
  for select to authenticated using (driver_id = (select auth.uid()));
revoke all on public.association_members from anon, authenticated;
grant select on public.association_members to authenticated;

create policy "Members read own association" on public.taxi_associations
  for select to authenticated using (exists (
    select 1 from public.association_members m where m.association_id = taxi_associations.id and m.driver_id = (select auth.uid())));
grant select (id, name, zone) on public.taxi_associations to authenticated;

create table if not exists public.association_ledger (
  id uuid primary key default gen_random_uuid(),
  association_id uuid not null references public.taxi_associations(id) on delete restrict,
  trip_id uuid not null unique references public.trips(id) on delete restrict,
  driver_id uuid references public.profiles(id) on delete set null,
  fare_cents integer not null check (fare_cents >= 0),
  amount_cents integer not null check (amount_cents > 0),
  paid_out_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists association_ledger_association_idx on public.association_ledger (association_id, created_at desc);
create index if not exists association_ledger_driver_idx on public.association_ledger (driver_id);
alter table public.association_ledger enable row level security;
revoke all on public.association_ledger from anon, authenticated;

create or replace function private.taxiya_association_share()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare assoc public.taxi_associations%rowtype; share integer;
begin
  if new.driver_id is null or new.amount_cents <= 0 then return new; end if;
  select a.* into assoc from public.association_members m join public.taxi_associations a on a.id = m.association_id
   where m.driver_id = new.driver_id and a.active;
  if not found or assoc.share_bps <= 0 then return new; end if;
  share := least(round(new.amount_cents * assoc.share_bps / 10000.0)::integer, new.platform_fee_cents);
  if share <= 0 then return new; end if;
  insert into public.association_ledger (association_id, trip_id, driver_id, fare_cents, amount_cents)
  values (assoc.id, new.trip_id, new.driver_id, new.amount_cents, share)
  on conflict (trip_id) do nothing;
  return new;
end;
$$;
revoke all on function private.taxiya_association_share() from public, anon, authenticated;
drop trigger if exists taxiya_association_share on public.trip_payments;
create trigger taxiya_association_share after insert on public.trip_payments
  for each row execute function private.taxiya_association_share();

-- Admin summary (server with the service role, after the admin check).
create or replace function public.admin_association_summary()
returns table (id uuid, name text, zone text, contact_name text, contact_phone text, share_bps integer, active boolean,
               members integer, trips integer, owed_cents bigint, paid_cents bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select a.id, a.name, a.zone, a.contact_name, a.contact_phone, a.share_bps, a.active,
         (select count(*)::integer from public.association_members m where m.association_id = a.id),
         (select count(*)::integer from public.association_ledger l where l.association_id = a.id),
         (select coalesce(sum(l.amount_cents), 0)::bigint from public.association_ledger l where l.association_id = a.id and l.paid_out_at is null),
         (select coalesce(sum(l.amount_cents), 0)::bigint from public.association_ledger l where l.association_id = a.id and l.paid_out_at is not null)
    from public.taxi_associations a
   order by a.name;
$$;
revoke all on function public.admin_association_summary() from public, anon, authenticated;
grant execute on function public.admin_association_summary() to service_role;

create or replace function public.admin_mark_association_paid(p_association_id uuid)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare total bigint;
begin
  with paid as (
    update public.association_ledger set paid_out_at = now()
     where association_id = p_association_id and paid_out_at is null
    returning amount_cents)
  select coalesce(sum(amount_cents), 0) into total from paid;
  return total;
end;
$$;
revoke all on function public.admin_mark_association_paid(uuid) from public, anon, authenticated;
grant execute on function public.admin_mark_association_paid(uuid) to service_role;
