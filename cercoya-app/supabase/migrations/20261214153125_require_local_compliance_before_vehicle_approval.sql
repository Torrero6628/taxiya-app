-- Exported from the live Supabase project (applied directly, not previously in GitHub).
-- An approved vehicle is eligible for dispatch only after an administrator
-- explicitly records that local taxi/VTC compliance has been checked.
-- Enforce this in PostgreSQL as well as the admin API so no service-role
-- endpoint or future code path can mark a vehicle approved without the check.
alter table public.vehicles
  drop constraint if exists vehicles_local_compliance_required_check;

alter table public.vehicles
  add constraint vehicles_local_compliance_required_check
  check (
    verification_status <> 'approved'
    or verification_checklist @> '{"local_compliance_verified": true}'::jsonb
  )
  not valid;

alter table public.vehicles
  validate constraint vehicles_local_compliance_required_check;

comment on constraint vehicles_local_compliance_required_check on public.vehicles is
  'Prevents vehicle approval and dispatch eligibility until an administrator records local_compliance_verified=true in the verification checklist.';
