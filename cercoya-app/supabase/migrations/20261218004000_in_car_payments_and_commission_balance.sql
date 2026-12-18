-- TAXIYA: in-car payments and the driver's commission balance (owner decision, 2026-12-18).
-- * Passengers pay the driver in the car: by card on the driver's own terminal, or in cash.
--   TAXIYA never holds the passenger's money, so no Stripe is needed for trips.
-- * TAXIYA's 5% commission is owed on EVERY trip, card or cash, and is taken from the
--   driver's prepaid commission balance. Top-ups are bank transfers that an admin confirms.
-- * With a balance of zero or less a driver cannot go online; after a trip that takes the
--   balance to zero or below, the driver's vehicles go offline until the next top-up.
-- * Switch: private.taxiya_settings 'payment_mode' = 'in_car' (default) or 'stripe'.
--   In 'stripe' mode none of the balance rules apply and payouts work as before.

-- 1. Platform setting ------------------------------------------------------------
create table if not exists private.taxiya_settings (
  key text primary key,
  value text not null,
  updated_at timestamptz not null default now()
);
alter table private.taxiya_settings enable row level security;
revoke all on private.taxiya_settings from public, anon, authenticated;
insert into private.taxiya_settings (key, value) values ('payment_mode', 'in_car') on conflict (key) do nothing;

create or replace function private.in_car_payments()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select s.value from private.taxiya_settings s where s.key = 'payment_mode'), 'in_car') = 'in_car';
$$;
revoke all on function private.in_car_payments() from public, anon, authenticated;

-- 2. How the passenger pays (chosen at booking, can be corrected by the driver) ---
--    The commission is 5% of the fare whatever the method, so a change never alters it.
alter table public.trips add column if not exists payment_method text;
alter table public.trips drop constraint if exists trips_payment_method_check;
alter table public.trips add constraint trips_payment_method_check
  check (payment_method is null or payment_method in ('in_car_card', 'in_car_cash', 'in_car_mixed'));

-- 3. What each driver accepts, and the card terminal they use ---------------------
create table if not exists public.driver_payment_settings (
  driver_id uuid primary key references public.profiles(id) on delete cascade,
  accepts_card boolean not null default true,
  accepts_cash boolean not null default true,
  terminal_provider text check (terminal_provider is null or char_length(terminal_provider) between 1 and 80),
  terminal_reference text check (terminal_reference is null or char_length(terminal_reference) between 1 and 80),
  updated_at timestamptz not null default now(),
  check (accepts_card or accepts_cash),
  check (not accepts_card or terminal_provider is not null)
);
alter table public.driver_payment_settings enable row level security;
drop policy if exists "Drivers read own payment settings" on public.driver_payment_settings;
create policy "Drivers read own payment settings" on public.driver_payment_settings
  for select to authenticated using (driver_id = (select auth.uid()));
revoke all on public.driver_payment_settings from anon, authenticated;
grant select on public.driver_payment_settings to authenticated;

create or replace function public.save_my_payment_settings(
  p_accepts_card boolean, p_accepts_cash boolean, p_terminal_provider text, p_terminal_reference text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare me uuid := auth.uid();
begin
  if me is null or not exists (select 1 from public.profiles p where p.id = me and p.role = 'driver') then
    raise exception 'Driver profile required' using errcode = '42501';
  end if;
  if coalesce(p_accepts_card, false) = false and coalesce(p_accepts_cash, false) = false then
    raise exception 'PAYMENT_METHOD_REQUIRED: accept card, cash or both';
  end if;
  if coalesce(p_accepts_card, false) and nullif(btrim(coalesce(p_terminal_provider, '')), '') is null then
    raise exception 'TERMINAL_REQUIRED: name the card terminal provider';
  end if;
  insert into public.driver_payment_settings (driver_id, accepts_card, accepts_cash, terminal_provider, terminal_reference, updated_at)
  values (me, coalesce(p_accepts_card, false), coalesce(p_accepts_cash, false),
          nullif(btrim(coalesce(p_terminal_provider, '')), ''), nullif(btrim(coalesce(p_terminal_reference, '')), ''), now())
  on conflict (driver_id) do update set
    accepts_card = excluded.accepts_card, accepts_cash = excluded.accepts_cash,
    terminal_provider = excluded.terminal_provider, terminal_reference = excluded.terminal_reference, updated_at = now();
  return true;
end;
$$;
revoke all on function public.save_my_payment_settings(boolean, boolean, text, text) from public, anon, authenticated, service_role;
grant execute on function public.save_my_payment_settings(boolean, boolean, text, text) to authenticated;

-- 4. Commission balance: an append-only ledger -----------------------------------
create table if not exists public.driver_commission_ledger (
  id uuid primary key default gen_random_uuid(),
  driver_id uuid not null references public.profiles(id) on delete restrict,
  kind text not null check (kind in ('topup', 'commission', 'adjustment')),
  amount_cents integer not null check (amount_cents <> 0 and abs(amount_cents) <= 10000000),
  trip_id uuid unique references public.trips(id) on delete restrict,
  topup_request_id uuid unique,
  note text check (note is null or char_length(note) <= 500),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  check ((kind = 'commission' and amount_cents < 0 and trip_id is not null)
      or (kind = 'topup' and amount_cents > 0 and topup_request_id is not null)
      or (kind = 'adjustment' and trip_id is null))
);
create index if not exists driver_commission_ledger_driver_idx on public.driver_commission_ledger (driver_id, created_at desc);
create index if not exists driver_commission_ledger_created_by_idx on public.driver_commission_ledger (created_by);
alter table public.driver_commission_ledger enable row level security;
drop policy if exists "Drivers read own commission ledger" on public.driver_commission_ledger;
create policy "Drivers read own commission ledger" on public.driver_commission_ledger
  for select to authenticated using (driver_id = (select auth.uid()));
revoke all on public.driver_commission_ledger from anon, authenticated;
grant select on public.driver_commission_ledger to authenticated;

create or replace function private.guard_commission_ledger()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'The commission ledger is append-only; add an adjustment instead';
end;
$$;
drop trigger if exists guard_commission_ledger on public.driver_commission_ledger;
create trigger guard_commission_ledger before update or delete on public.driver_commission_ledger
  for each row execute function private.guard_commission_ledger();

create or replace function public.driver_balance_cents(p_driver_id uuid)
returns bigint
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(sum(l.amount_cents), 0)::bigint from public.driver_commission_ledger l where l.driver_id = p_driver_id;
$$;
revoke all on function public.driver_balance_cents(uuid) from public, anon, authenticated;
grant execute on function public.driver_balance_cents(uuid) to service_role;

create or replace function public.get_my_commission_balance()
returns bigint
language sql
stable
security definer
set search_path = ''
as $$ select public.driver_balance_cents(auth.uid()); $$;
revoke all on function public.get_my_commission_balance() from public, anon, authenticated, service_role;
grant execute on function public.get_my_commission_balance() to authenticated;

-- 5. Top-up requests (bank transfer, confirmed by an admin) ------------------------
create table if not exists public.driver_topup_requests (
  id uuid primary key default gen_random_uuid(),
  driver_id uuid not null references public.profiles(id) on delete restrict,
  amount_cents integer not null check (amount_cents between 500 and 100000),
  transfer_reference text not null check (char_length(transfer_reference) between 1 and 80),
  status text not null default 'pending' check (status in ('pending', 'confirmed', 'rejected')),
  admin_note text check (admin_note is null or char_length(admin_note) <= 500),
  processed_by uuid references public.profiles(id) on delete set null,
  processed_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists driver_topup_requests_driver_idx on public.driver_topup_requests (driver_id, created_at desc);
create index if not exists driver_topup_requests_pending_idx on public.driver_topup_requests (created_at) where status = 'pending';
create index if not exists driver_topup_requests_processed_by_idx on public.driver_topup_requests (processed_by);
alter table public.driver_topup_requests enable row level security;
drop policy if exists "Drivers read own top-up requests" on public.driver_topup_requests;
create policy "Drivers read own top-up requests" on public.driver_topup_requests
  for select to authenticated using (driver_id = (select auth.uid()));
revoke all on public.driver_topup_requests from anon, authenticated;
grant select on public.driver_topup_requests to authenticated;
alter table public.driver_commission_ledger drop constraint if exists driver_commission_ledger_topup_request_fkey;
alter table public.driver_commission_ledger add constraint driver_commission_ledger_topup_request_fkey
  foreign key (topup_request_id) references public.driver_topup_requests(id) on delete restrict;

create or replace function public.request_balance_topup(p_amount_cents integer, p_transfer_reference text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare me uuid := auth.uid(); new_id uuid;
begin
  if me is null or not exists (select 1 from public.profiles p where p.id = me and p.role = 'driver') then
    raise exception 'Driver profile required' using errcode = '42501';
  end if;
  if p_amount_cents is null or p_amount_cents not between 500 and 100000 then
    raise exception 'TOPUP_AMOUNT: between 5 and 1000 EUR';
  end if;
  if nullif(btrim(coalesce(p_transfer_reference, '')), '') is null or char_length(btrim(p_transfer_reference)) > 80 then
    raise exception 'TOPUP_REFERENCE: give the bank transfer reference';
  end if;
  if (select count(*) from public.driver_topup_requests r where r.driver_id = me and r.status = 'pending') >= 3 then
    raise exception 'TOPUP_PENDING: wait until your pending top-ups are checked';
  end if;
  insert into public.driver_topup_requests (driver_id, amount_cents, transfer_reference)
  values (me, p_amount_cents, btrim(p_transfer_reference)) returning id into new_id;
  return new_id;
end;
$$;
revoke all on function public.request_balance_topup(integer, text) from public, anon, authenticated, service_role;
grant execute on function public.request_balance_topup(integer, text) to authenticated;

-- Admin decision (called by the server with the service role after an admin check).
create or replace function public.process_balance_topup(p_request_id uuid, p_admin_id uuid, p_approve boolean, p_note text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare req public.driver_topup_requests%rowtype;
begin
  if not exists (select 1 from public.profiles p where p.id = p_admin_id and p.is_admin) then
    raise exception 'ADMIN_REQUIRED' using errcode = '42501';
  end if;
  select * into req from public.driver_topup_requests where id = p_request_id for update;
  if not found then raise exception 'TOPUP_NOT_FOUND'; end if;
  if req.status <> 'pending' then raise exception 'TOPUP_ALREADY_PROCESSED'; end if;
  update public.driver_topup_requests
     set status = case when p_approve then 'confirmed' else 'rejected' end,
         admin_note = nullif(btrim(coalesce(p_note, '')), ''), processed_by = p_admin_id, processed_at = now()
   where id = req.id;
  if p_approve then
    insert into public.driver_commission_ledger (driver_id, kind, amount_cents, topup_request_id, note, created_by)
    values (req.driver_id, 'topup', req.amount_cents, req.id, 'Bank transfer ' || req.transfer_reference, p_admin_id);
    return 'confirmed';
  end if;
  return 'rejected';
end;
$$;
revoke all on function public.process_balance_topup(uuid, uuid, boolean, text) from public, anon, authenticated;
grant execute on function public.process_balance_topup(uuid, uuid, boolean, text) to service_role;

-- 6. Every completed trip owes 5% from the balance ---------------------------------
create or replace function private.taxiya_charge_trip_commission()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.in_car_payments() or new.driver_id is null or new.platform_fee_cents <= 0 then
    return new;
  end if;
  insert into public.driver_commission_ledger (driver_id, kind, amount_cents, trip_id, note)
  values (new.driver_id, 'commission', -new.platform_fee_cents, new.trip_id, 'TAXIYA 5% commission')
  on conflict (trip_id) do nothing;
  if public.driver_balance_cents(new.driver_id) <= 0 then
    update public.vehicles set is_online = false, is_available = false, updated_at = now()
     where driver_id = new.driver_id and (is_online or is_available);
    delete from public.vehicle_locations where driver_id = new.driver_id;
  end if;
  return new;
end;
$$;
revoke all on function private.taxiya_charge_trip_commission() from public, anon, authenticated;
drop trigger if exists taxiya_charge_trip_commission on public.trip_payments;
create trigger taxiya_charge_trip_commission after insert on public.trip_payments
  for each row execute function private.taxiya_charge_trip_commission();

-- The driver already holds the fare in in-car mode: no platform payout to open.
create or replace function public.taxiya_open_driver_payout()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if private.in_car_payments() then
    return new;
  end if;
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

-- 7. No balance, no going online ---------------------------------------------------
create or replace function private.taxiya_require_commission_balance()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if private.in_car_payments() and (new.is_online is true or new.is_available is true)
     and public.driver_balance_cents(new.driver_id) <= 0 then
    raise exception 'BALANCE_REQUIRED: top up your TAXIYA commission balance to go online' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke all on function private.taxiya_require_commission_balance() from public, anon, authenticated;
drop trigger if exists taxiya_require_commission_balance on public.vehicles;
create trigger taxiya_require_commission_balance
  before update of is_online, is_available on public.vehicles
  for each row
  when ((new.is_online is true and old.is_online is distinct from true) or (new.is_available is true and old.is_available is distinct from true))
  execute function private.taxiya_require_commission_balance();

-- 8. Payment method: passenger chooses at booking; the passenger (before pickup) or the
--    assigned driver (until 24 h after completion) can correct it.
create or replace function public.set_trip_payment_method(p_trip_id uuid, p_method text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'Authentication required'; end if;
  -- in_car_mixed: part cash, part card (e.g. not enough cash). Only the driver records it.
  if p_method not in ('in_car_card', 'in_car_cash', 'in_car_mixed') then raise exception 'INVALID_PAYMENT_METHOD'; end if;
  if p_method = 'in_car_mixed' and not exists (select 1 from public.trips t where t.id = p_trip_id and t.assigned_driver_id = me) then
    return false;
  end if;
  update public.trips t set payment_method = p_method, updated_at = now()
   where t.id = p_trip_id
     and ((t.passenger_id = me and t.status in ('requested', 'accepted', 'driver_arriving'))
       or (t.assigned_driver_id = me and (t.status in ('accepted', 'driver_arriving', 'in_progress')
            or (t.status = 'completed' and t.completed_at > now() - interval '24 hours'))));
  return found;
end;
$$;
revoke all on function public.set_trip_payment_method(uuid, text) from public, anon, authenticated, service_role;
grant execute on function public.set_trip_payment_method(uuid, text) to authenticated;
