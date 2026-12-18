-- Exported from the live Supabase project (applied directly, not previously in GitHub).
create index if not exists vehicle_authorizations_document_id_idx on public.vehicle_authorizations (document_id);
create index if not exists vehicle_authorizations_reviewed_by_idx on public.vehicle_authorizations (reviewed_by);
create index if not exists vehicle_registry_checks_reviewed_by_idx on public.vehicle_registry_checks (reviewed_by);
