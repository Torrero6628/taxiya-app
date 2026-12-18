-- TAXIYA-APP: push notifications for the Android/iPhone app.
-- device_push_tokens: one row per installed app (Firebase token). push_outbox: queue with safe claiming.
-- The database only queues messages; the server (/api/push/dispatch) claims and sends them with Firebase.

create table if not exists public.device_push_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  token text not null unique check (char_length(token) between 20 and 4096),
  platform text not null check (platform in ('android', 'ios')),
  language text not null default 'es' check (language in ('es', 'en', 'ru', 'fr')),
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);
create index if not exists device_push_tokens_user_idx on public.device_push_tokens (user_id);

create table if not exists public.push_outbox (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  trip_id uuid references public.trips(id) on delete set null,
  offer_id uuid references public.trip_driver_offers(id) on delete set null,
  kind text not null check (kind in ('new_offer', 'driver_assigned', 'driver_arriving', 'trip_completed', 'trip_cancelled')),
  dedupe_key text not null,
  status text not null default 'pending' check (status in ('pending', 'sent', 'failed', 'skipped')),
  attempts integer not null default 0,
  claim_id uuid,
  claimed_at timestamptz,
  next_attempt_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '15 minutes'),
  delivered_tokens text[] not null default '{}',
  created_at timestamptz not null default now(),
  sent_at timestamptz,
  unique (user_id, dedupe_key)
);
create index if not exists push_outbox_pending_idx on public.push_outbox (next_attempt_at) where status = 'pending';
create index if not exists push_outbox_trip_idx on public.push_outbox (trip_id);
create index if not exists push_outbox_offer_idx on public.push_outbox (offer_id);

alter table public.device_push_tokens enable row level security;
alter table public.push_outbox enable row level security;
-- No policies and no grants for clients: tokens and the queue are touched only by the server (service role).
revoke all on public.device_push_tokens from anon, authenticated;
revoke all on public.push_outbox from anon, authenticated;

-- Queue a message when a trip changes status. Errors here never block the trip.
create or replace function public.taxiya_queue_trip_push()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status is not distinct from old.status then
    return new;
  end if;
  begin
    if new.status = 'accepted' and new.passenger_id is not null and new.assigned_driver_id is not null then
      insert into public.push_outbox (user_id, trip_id, kind, dedupe_key)
      values (new.passenger_id, new.id, 'driver_assigned', 'driver_assigned:' || new.id || ':' || new.assigned_driver_id)
      on conflict (user_id, dedupe_key) do nothing;
    elsif new.status = 'driver_arriving' and new.passenger_id is not null and new.assigned_driver_id is not null then
      insert into public.push_outbox (user_id, trip_id, kind, dedupe_key)
      values (new.passenger_id, new.id, 'driver_arriving', 'driver_arriving:' || new.id || ':' || new.assigned_driver_id)
      on conflict (user_id, dedupe_key) do nothing;
    elsif new.status = 'completed' and new.passenger_id is not null then
      insert into public.push_outbox (user_id, trip_id, kind, dedupe_key)
      values (new.passenger_id, new.id, 'trip_completed', 'trip_completed:' || new.id)
      on conflict (user_id, dedupe_key) do nothing;
    elsif new.status = 'cancelled' and old.status in ('accepted', 'driver_arriving', 'in_progress', 'cancellation_pending') and old.assigned_driver_id is not null then
      -- Only the confirmed cancellation notifies; "cancellation_pending" is not a cancellation yet.
      -- The reason is unknown here, so the text stays neutral.
      insert into public.push_outbox (user_id, trip_id, kind, dedupe_key)
      values (old.assigned_driver_id, new.id, 'trip_cancelled', 'trip_cancelled:' || new.id || ':' || old.assigned_driver_id)
      on conflict (user_id, dedupe_key) do nothing;
    end if;
  exception when others then
    null;
  end;
  return new;
end;
$$;

-- A new ride offer: the driver has a short window to answer, so this is the key notification.
create or replace function public.taxiya_queue_offer_push()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = 'pending' then
    begin
      insert into public.push_outbox (user_id, trip_id, offer_id, kind, dedupe_key, expires_at)
      values (new.driver_id, new.trip_id, new.id, 'new_offer', 'new_offer:' || new.id, new.expires_at)
      on conflict (user_id, dedupe_key) do nothing;
    exception when others then
      null;
    end;
  end if;
  return new;
end;
$$;

revoke all on function public.taxiya_queue_trip_push() from public, anon, authenticated;
revoke all on function public.taxiya_queue_offer_push() from public, anon, authenticated;

drop trigger if exists taxiya_queue_trip_push on public.trips;
create trigger taxiya_queue_trip_push
  after update of status on public.trips
  for each row execute function public.taxiya_queue_trip_push();

drop trigger if exists taxiya_queue_offer_push on public.trip_driver_offers;
create trigger taxiya_queue_offer_push
  after insert on public.trip_driver_offers
  for each row execute function public.taxiya_queue_offer_push();

-- Claim a batch for sending. FOR UPDATE SKIP LOCKED means two dispatchers never get the same row.
-- A claim is a lease: if the sender crashes, the row becomes claimable again after the lease ends.
-- Stale messages (offer expired, trip state moved on, account deleting) are skipped, never sent.
create or replace function public.claim_push_messages(p_limit integer default 25, p_lease_seconds integer default 60)
returns table (id uuid, user_id uuid, trip_id uuid, offer_id uuid, kind text, attempts integer, claim_id uuid, expires_at timestamptz, delivered_tokens text[])
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.push_outbox o set status = 'skipped'
   where o.status = 'pending'
     and (
       o.expires_at <= now()
       or exists (select 1 from public.account_deletion_requests d where d.user_id = o.user_id and d.status in ('pending', 'completed'))
       or (o.kind = 'new_offer' and not exists (select 1 from public.trip_driver_offers f where f.id = o.offer_id and f.status = 'pending' and f.expires_at > now()))
       or (o.kind = 'driver_assigned' and not exists (select 1 from public.trips t where t.id = o.trip_id and t.status in ('accepted', 'driver_arriving')))
       or (o.kind = 'driver_arriving' and not exists (select 1 from public.trips t where t.id = o.trip_id and t.status = 'driver_arriving'))
       or (o.kind = 'trip_completed' and not exists (select 1 from public.trips t where t.id = o.trip_id and t.status = 'completed'))
       or (o.kind = 'trip_cancelled' and not exists (select 1 from public.trips t where t.id = o.trip_id and t.status = 'cancelled'))
     );

  update public.push_outbox o set status = 'failed'
   where o.status = 'pending' and o.attempts >= 5
     and (o.claimed_at is null or o.claimed_at < now() - make_interval(secs => p_lease_seconds));

  return query
  with picked as (
    select o.id from public.push_outbox o
     where o.status = 'pending'
       and o.next_attempt_at <= now()
       and (o.claimed_at is null or o.claimed_at < now() - make_interval(secs => p_lease_seconds))
     order by o.created_at
     limit greatest(1, least(p_limit, 100))
     for update skip locked
  )
  update public.push_outbox o
     set claim_id = gen_random_uuid(), claimed_at = now(), attempts = o.attempts + 1
    from picked
   where o.id = picked.id
  returning o.id, o.user_id, o.trip_id, o.offer_id, o.kind, o.attempts, o.claim_id, o.expires_at, o.delivered_tokens;
end;
$$;

-- Confirm the result of a claim. Only the holder of the current claim can change the row.
create or replace function public.ack_push_message(p_id uuid, p_claim_id uuid, p_outcome text, p_delivered text[] default '{}')
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  changed integer;
begin
  if p_outcome not in ('sent', 'retry', 'skipped', 'failed') then
    raise exception 'INVALID_OUTCOME';
  end if;
  update public.push_outbox o
     set status = case p_outcome when 'retry' then 'pending' else p_outcome end,
         sent_at = case when p_outcome = 'sent' then now() else o.sent_at end,
         delivered_tokens = coalesce(p_delivered, '{}'),
         claim_id = case when p_outcome = 'retry' then null else o.claim_id end,
         claimed_at = case when p_outcome = 'retry' then null else o.claimed_at end,
         next_attempt_at = case when p_outcome = 'retry' then now() + make_interval(secs => 15 * o.attempts * o.attempts) else o.next_attempt_at end
   where o.id = p_id and o.claim_id = p_claim_id and o.status = 'pending';
  get diagnostics changed = row_count;
  return changed = 1;
end;
$$;

revoke all on function public.claim_push_messages(integer, integer) from public, anon, authenticated;
revoke all on function public.ack_push_message(uuid, uuid, text, text[]) from public, anon, authenticated;
grant execute on function public.claim_push_messages(integer, integer) to service_role;
grant execute on function public.ack_push_message(uuid, uuid, text, text[]) to service_role;
