-- Passenger account: editable personal fields, saved destinations and payment metadata.
-- Column-level UPDATE grants prevent passengers from changing roles or Stripe identifiers.

alter table public.profiles
  add column if not exists stripe_customer_id text,
  add column if not exists stripe_default_payment_method_id text,
  add column if not exists stripe_card_setup_at timestamptz;

create unique index if not exists profiles_stripe_customer_id_unique
  on public.profiles (stripe_customer_id)
  where stripe_customer_id is not null;

drop policy if exists "Users can update their own basic profile" on public.profiles;
create policy "Users can update their own basic profile"
  on public.profiles
  for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

grant update (full_name, phone, city) on public.profiles to authenticated;

create table if not exists public.passenger_saved_places (
  id uuid primary key default gen_random_uuid(),
  passenger_id uuid not null default auth.uid()
    references public.profiles(id) on delete cascade,
  label text not null check (char_length(trim(label)) between 1 and 40),
  address text not null check (char_length(trim(address)) between 1 and 250),
  created_at timestamptz not null default now(),
  constraint passenger_saved_places_owner_required check (passenger_id is not null)
);

create index if not exists passenger_saved_places_owner_created_idx
  on public.passenger_saved_places (passenger_id, created_at desc);

alter table public.passenger_saved_places enable row level security;

drop policy if exists "Passengers can read their saved places" on public.passenger_saved_places;
create policy "Passengers can read their saved places"
  on public.passenger_saved_places
  for select to authenticated
  using (auth.uid() = passenger_id);

drop policy if exists "Passengers can add their saved places" on public.passenger_saved_places;
create policy "Passengers can add their saved places"
  on public.passenger_saved_places
  for insert to authenticated
  with check (
    auth.uid() = passenger_id
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'passenger'
    )
  );

drop policy if exists "Passengers can delete their saved places" on public.passenger_saved_places;
create policy "Passengers can delete their saved places"
  on public.passenger_saved_places
  for delete to authenticated
  using (
    auth.uid() = passenger_id
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'passenger'
    )
  );

grant select, insert, delete on public.passenger_saved_places to authenticated;

comment on table public.passenger_saved_places is
  'Passenger-owned saved pickup and destination addresses; protected by owner-scoped RLS.';
