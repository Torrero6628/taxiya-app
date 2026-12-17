-- Exported from the live Supabase project (applied directly, not previously in GitHub).
alter table public.trip_safety_reports drop column if exists admin_notes;
alter table public.trip_safety_reports drop column if exists assigned_admin_id;
drop index if exists public.trip_safety_reports_assigned_admin_idx;
create table if not exists public.trip_safety_report_reviews (
  report_id uuid primary key references public.trip_safety_reports(id) on delete restrict,
  admin_notes text not null default '' check (length(admin_notes) <= 5000),
  updated_by uuid not null default auth.uid() references public.profiles(id) on delete restrict,
  updated_at timestamptz not null default now()
);
comment on table public.trip_safety_report_reviews is 'Private administrator-only notes for TAXIYA safety incident reports. Never visible to reporters.';
alter table public.trip_safety_report_reviews enable row level security;
alter table public.trip_safety_report_reviews force row level security;
drop policy if exists "Admins can read safety report reviews" on public.trip_safety_report_reviews;
create policy "Admins can read safety report reviews" on public.trip_safety_report_reviews for select to authenticated using ((select private.taxiya_is_admin()));
drop policy if exists "Admins can create safety report reviews" on public.trip_safety_report_reviews;
create policy "Admins can create safety report reviews" on public.trip_safety_report_reviews for insert to authenticated with check ((select private.taxiya_is_admin()) and updated_by = (select auth.uid()));
drop policy if exists "Admins can update safety report reviews" on public.trip_safety_report_reviews;
create policy "Admins can update safety report reviews" on public.trip_safety_report_reviews for update to authenticated using ((select private.taxiya_is_admin())) with check ((select private.taxiya_is_admin()) and updated_by = (select auth.uid()));
revoke all on public.trip_safety_report_reviews from anon;
revoke all on public.trip_safety_report_reviews from authenticated;
grant select, insert, update on public.trip_safety_report_reviews to authenticated;
create or replace function private.taxiya_guard_safety_report_review_update() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.report_id is distinct from old.report_id then raise exception 'Safety report review cannot be moved to another report'; end if;
  new.updated_by := auth.uid();
  new.updated_at := now();
  return new;
end; $$;
drop trigger if exists trip_safety_report_reviews_guard_update on public.trip_safety_report_reviews;
create trigger trip_safety_report_reviews_guard_update before update on public.trip_safety_report_reviews for each row execute function private.taxiya_guard_safety_report_review_update();
revoke all on function private.taxiya_guard_safety_report_review_update() from public, anon, authenticated;
