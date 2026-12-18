-- TAXIYA-APP: driver payout ledger (held until the passenger rates), driver earnings view, driver suspensions.
-- The ledger records state only; moving money through Stripe stays a separate, owner-approved step.

-- 1) Payout ledger -----------------------------------------------------------
create table if not exists public.driver_payouts (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null unique references public.trips(id) on delete restrict,
  driver_id uuid not null references public.profiles(id) on delete restrict,
  amount_cents integer not null check (amount_cents >= 0),
  status text not null default 'awaiting_rating'
    check (status in ('awaiting_rating', 'released', 'paid', 'failed', 'cancelled')),
  stripe_transfer_id text,
  released_at timestamptz,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists driver_payouts_driver_idx on public.driver_payouts (driver_id, created_at desc);
create index if not exists driver_payouts_status_idx on public.driver_payouts (status) where status in ('awaiting_rating', 'released');

alter table public.driver_payouts enable row level security;
drop policy if exists "Drivers read own payouts" on public.driver_payouts;
create policy "Drivers read own payouts" on public.driver_payouts
  for select to authenticated using (driver_id = (select auth.uid()));
revoke all on public.driver_payouts from anon, authenticated;
grant select on public.driver_payouts to authenticated;

-- Backfill: payments that already exist get a ledger row too.
insert into public.driver_payouts (trip_id, driver_id, amount_cents, status, released_at)
select p.trip_id, p.driver_id, p.driver_payout_cents,
       case when r.trip_id is not null then 'released' else 'awaiting_rating' end,
       case when r.trip_id is not null then now() end
  from public.trip_payments p
  left join (select distinct trip_id from public.trip_ratings) r on r.trip_id = p.trip_id
 where p.driver_id is not null and p.payment_status in ('pending', 'authorized', 'paid')
on conflict (trip_id) do nothing;

create or replace function public.taxiya_open_driver_payout()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.driver_id is not null and new.payment_status in ('pending', 'authorized', 'paid') then
    insert into public.driver_payouts (trip_id, driver_id, amount_cents, status, released_at)
    values (
      new.trip_id, new.driver_id, new.driver_payout_cents,
      case when exists (select 1 from public.trip_ratings r where r.trip_id = new.trip_id) then 'released' else 'awaiting_rating' end,
      case when exists (select 1 from public.trip_ratings r where r.trip_id = new.trip_id) then now() end
    ) on conflict (trip_id) do nothing;
  end if;
  return new;
end;
$$;
revoke all on function public.taxiya_open_driver_payout() from public, anon, authenticated;
drop trigger if exists taxiya_open_driver_payout on public.trip_payments;
create trigger taxiya_open_driver_payout
after insert on public.trip_payments
for each row execute function public.taxiya_open_driver_payout();

create or replace function public.taxiya_release_payout_on_rating()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.driver_payouts
     set status = 'released', released_at = now(), updated_at = now()
   where trip_id = new.trip_id and status = 'awaiting_rating';
  return new;
end;
$$;
revoke all on function public.taxiya_release_payout_on_rating() from public, anon, authenticated;
drop trigger if exists taxiya_release_payout_on_rating on public.trip_ratings;
create trigger taxiya_release_payout_on_rating
after insert on public.trip_ratings
for each row execute function public.taxiya_release_payout_on_rating();

-- 2) Driver earnings (per day) ----------------------------------------------
create or replace view public.driver_earnings
with (security_invoker = true) as
select p.driver_id,
       (coalesce(p.paid_at, p.created_at) at time zone 'Europe/Madrid')::date as day,
       count(*)::integer as trips,
       sum(p.amount_cents)::integer as gross_cents,
       sum(p.platform_fee_cents)::integer as commission_cents,
       sum(p.driver_payout_cents)::integer as net_cents
  from public.trip_payments p
 where p.payment_status = 'paid' and p.driver_id is not null
 group by p.driver_id, (coalesce(p.paid_at, p.created_at) at time zone 'Europe/Madrid')::date;
revoke all on public.driver_earnings from anon;
grant select on public.driver_earnings to authenticated;

-- 3) Driver suspensions -----------------------------------------------------
create table if not exists public.driver_suspensions (
  id uuid primary key default gen_random_uuid(),
  driver_id uuid not null references public.profiles(id) on delete restrict,
  reason text not null check (reason in ('expired_documents', 'complaints', 'fraud_suspicion', 'admin_decision', 'other')),
  note text check (note is null or length(note) <= 1000),
  starts_at timestamptz not null default now(),
  ends_at timestamptz,
  lifted_at timestamptz,
  lifted_by uuid references public.profiles(id) on delete set null,
  lift_note text check (lift_note is null or length(lift_note) <= 1000),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  check (ends_at is null or ends_at > starts_at)
);
create index if not exists driver_suspensions_driver_idx on public.driver_suspensions (driver_id, starts_at desc);
create index if not exists driver_suspensions_created_by_idx on public.driver_suspensions (created_by);
create index if not exists driver_suspensions_lifted_by_idx on public.driver_suspensions (lifted_by);

alter table public.driver_suspensions enable row level security;
drop policy if exists "Drivers read own suspensions" on public.driver_suspensions;
create policy "Drivers read own suspensions" on public.driver_suspensions
  for select to authenticated using (driver_id = (select auth.uid()));
revoke all on public.driver_suspensions from anon, authenticated;
grant select on public.driver_suspensions to authenticated;

create or replace function public.is_driver_suspended(p_driver_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.driver_suspensions s
     where s.driver_id = p_driver_id
       and s.lifted_at is null
       and s.starts_at <= now()
       and (s.ends_at is null or s.ends_at > now())
  );
$$;
revoke all on function public.is_driver_suspended(uuid) from public, anon, authenticated;
grant execute on function public.is_driver_suspended(uuid) to service_role;

-- A new suspension takes the driver's vehicles offline immediately.
create or replace function public.taxiya_apply_suspension()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.vehicles set is_online = false, is_available = false, updated_at = now()
   where driver_id = new.driver_id;
  return new;
end;
$$;
revoke all on function public.taxiya_apply_suspension() from public, anon, authenticated;
drop trigger if exists taxiya_apply_suspension on public.driver_suspensions;
create trigger taxiya_apply_suspension
after insert on public.driver_suspensions
for each row execute function public.taxiya_apply_suspension();

-- A suspended driver cannot go back online or become available.
create or replace function public.taxiya_block_suspended_vehicle_online()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (new.is_online or new.is_available) and public.is_driver_suspended(new.driver_id) then
    new.is_online := false;
    new.is_available := false;
  end if;
  return new;
end;
$$;
revoke all on function public.taxiya_block_suspended_vehicle_online() from public, anon, authenticated;
drop trigger if exists taxiya_block_suspended_vehicle_online on public.vehicles;
create trigger taxiya_block_suspended_vehicle_online
before insert or update on public.vehicles
for each row execute function public.taxiya_block_suspended_vehicle_online();
