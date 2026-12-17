-- TAXIYA-APP: push notifications for the Android/iPhone app.
-- device_push_tokens: one row per installed app. push_outbox: messages waiting to be sent.
-- The database only queues messages; the server (/api/push/dispatch) sends them with Firebase.

create table if not exists public.device_push_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  token text not null unique check (char_length(token) between 20 and 4096),
  platform text not null check (platform in ('android', 'ios')),
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);
create index if not exists device_push_tokens_user_idx on public.device_push_tokens (user_id);

create table if not exists public.push_outbox (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  trip_id uuid references public.trips(id) on delete set null,
  kind text not null check (kind in ('driver_assigned', 'driver_arriving', 'trip_completed', 'trip_cancelled_by_passenger', 'trip_cancelled')),
  status text not null default 'pending' check (status in ('pending', 'sent', 'failed', 'skipped')),
  attempts integer not null default 0,
  created_at timestamptz not null default now(),
  sent_at timestamptz
);
create index if not exists push_outbox_pending_idx on public.push_outbox (created_at) where status = 'pending';
create index if not exists push_outbox_user_idx on public.push_outbox (user_id);
create index if not exists push_outbox_trip_idx on public.push_outbox (trip_id);

alter table public.device_push_tokens enable row level security;
alter table public.push_outbox enable row level security;

drop policy if exists "Users read own push tokens" on public.device_push_tokens;
create policy "Users read own push tokens" on public.device_push_tokens
  for select to authenticated using (user_id = (select auth.uid()));

revoke all on public.device_push_tokens from anon, authenticated;
revoke all on public.push_outbox from anon, authenticated;
grant select on public.device_push_tokens to authenticated;
-- push_outbox has no policies and no grants: only the server (service role) reads and writes it.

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

  if new.status = 'accepted' and new.passenger_id is not null then
    insert into public.push_outbox (user_id, trip_id, kind) values (new.passenger_id, new.id, 'driver_assigned');
  elsif new.status = 'driver_arriving' and new.passenger_id is not null then
    insert into public.push_outbox (user_id, trip_id, kind) values (new.passenger_id, new.id, 'driver_arriving');
  elsif new.status = 'completed' and new.passenger_id is not null then
    insert into public.push_outbox (user_id, trip_id, kind) values (new.passenger_id, new.id, 'trip_completed');
  elsif new.status in ('cancelled', 'cancellation_pending') and old.assigned_driver_id is not null then
    insert into public.push_outbox (user_id, trip_id, kind) values (old.assigned_driver_id, new.id, 'trip_cancelled_by_passenger');
  end if;
  exception when others then
    null; -- a notification problem must never block a trip status change
  end;
  return new;
end;
$$;

revoke all on function public.taxiya_queue_trip_push() from public, anon, authenticated;

drop trigger if exists taxiya_queue_trip_push on public.trips;
create trigger taxiya_queue_trip_push
  after update of status on public.trips
  for each row execute function public.taxiya_queue_trip_push();
