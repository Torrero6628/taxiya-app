-- TAXIYA-APP: in-app account deletion requests (required by Apple App Store and Google Play).
-- The user asks in the app; an administrator completes it within 30 days.
-- Financial records are anonymised, not erased, because accounting law requires keeping them.

create table if not exists public.account_deletion_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  email_snapshot text,
  status text not null default 'pending' check (status in ('pending', 'completed', 'cancelled', 'rejected')),
  requested_at timestamptz not null default now(),
  processed_at timestamptz,
  processed_by uuid references public.profiles(id) on delete set null,
  note text check (note is null or length(note) <= 1000)
);

create unique index if not exists account_deletion_one_pending_per_user
  on public.account_deletion_requests (user_id) where status = 'pending';
create index if not exists account_deletion_requests_processed_by_idx
  on public.account_deletion_requests (processed_by);
create index if not exists account_deletion_requests_status_idx
  on public.account_deletion_requests (status, requested_at);

alter table public.account_deletion_requests enable row level security;

drop policy if exists "Users read own deletion requests" on public.account_deletion_requests;
create policy "Users read own deletion requests" on public.account_deletion_requests
  for select to authenticated using (user_id = (select auth.uid()));

revoke all on public.account_deletion_requests from anon, authenticated;
grant select on public.account_deletion_requests to authenticated;
-- Writes happen only through the server (service role) after checks such as "no active trip".
