-- Exported from the live Supabase project (applied directly, not previously in GitHub).
create index if not exists trip_safety_reports_assigned_admin_idx on public.trip_safety_reports(assigned_admin_id) where assigned_admin_id is not null;
