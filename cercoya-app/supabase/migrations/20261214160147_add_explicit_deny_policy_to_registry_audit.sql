-- Exported from the live Supabase project (applied directly, not previously in GitHub).
-- Make the default-deny posture explicit for the private government-registry audit table.
-- Client roles retain no grants; service_role is the only permitted application writer.
drop policy if exists "TAXIYA deny client registry checks" on public.vehicle_registry_checks;
create policy "TAXIYA deny client registry checks"
  on public.vehicle_registry_checks
  for all
  to anon, authenticated
  using (false)
  with check (false);
