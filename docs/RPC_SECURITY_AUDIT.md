# TAXIYA — RPC / RLS security audit

Audit date: 2026-12-17. Read-only inspection of Supabase's security advisor, the full function definitions, privileges, RLS status, and application callers on the PR #27 branch. Changes are proposed in a migration, not applied. The audit is limited to the 13 advisor findings and six tables originally listed; it is not a full penetration test.

## 1. Leaked Password Protection

The advisor reports protection disabled. The project is on the Free plan; Supabase documents this feature as Pro or higher.

Owner: open Supabase Dashboard → Authentication → Sign In / Providers → Email → Leaked Password Protection (also labelled Prevent use of leaked passwords). Only after approving a suitable plan, enable and save it.

Official documentation: https://supabase.com/docs/guides/auth/password-security

No plan upgrade, billing action, authentication setting change, or production mutation was performed.

## 2. SECURITY DEFINER RPCs (all 13)

Before: all 13 granted EXECUTE to authenticated and service_role, not anon. All definitions use an empty search_path. After: 12 retain authenticated access with identity, role and ownership checks; the legacy direct cancellation entry point is restricted to service_role (not activated). All retain service_role grants and no anonymous access.

| RPC | Decision | Rationale / safeguard |
|---|---|---|
| `accept_trip_request` | Keep; hardened | Driver profile and matching owned offer before reading/locking the trip; existing permit, GPS, suspension and assignment checks retained. |
| `begin_passenger_trip_cancellation` | Server only; revoke authenticated | Identity check exists, but unused by application; direct call sets cancellation_pending outside the server cancellation workflow. No new route or transfer added. |
| `complete_driver_trip` | Keep; hardened | Driver role and assigned-driver ownership; existing fare, commission and completion logic preserved. |
| `confirm_passenger_boarding` | Keep; hardened | Passenger role, trip passenger ID and existing boarding-state checks. |
| `confirm_trip_completion_act` | Keep; hardened | Passenger role, own completion act and completed trip. |
| `decline_trip_offer` | Keep; hardened | Driver role and own offer before dispatch. |
| `get_my_trip_offers` | Keep; already guarded | Explicit driver profile, own eligible vehicles/offers; existing dispatch polling. |
| `mark_driver_arrived` | Keep; hardened | Driver role, assigned-driver ownership, arrival/GPS checks. |
| `set_vehicle_availability` | Keep; hardened | Driver role, owned vehicle and existing eligibility/availability rules. |
| `update_driver_trip_location` | Keep; hardened | Driver role, assigned trip and GPS/status checks. |
| `update_driver_trip_status` | Keep; hardened | Driver role, assigned trip and permitted state transitions. |
| `update_my_vehicle_capacity` | Keep; hardened | Driver role, owned offline vehicle and existing equipment checks. |
| `update_my_vehicle_location` | Keep; already guarded | Driver profile, owned vehicle, coordinates, approval/current authorization. |

Exact signatures are recorded in the migration and checked by the SQL regression tests. The inspection located eight of these RPC names in the driver page. Four other legitimate role-scoped operations are kept for the relevant workflow/API compatibility despite no matching direct call in the inspected source snapshot. The legacy cancellation RPC was not referenced by the inspected application or other database functions; the authenticated server route calls the separate `cancel_my_trip_request` path. Cancellation fee, commission, payout and Stripe transfers are not changed.

The advisor may still warn for deliberately authenticated SECURITY DEFINER RPCs even when their internal checks are correct. Do not blanket revoke the driver operations or rewrite them as invoker functions without evaluating their table privileges and state transitions.

## 3. RLS without policy (all six)

| Table | Before: SELECT via service_role | Proposed |
|---|---|---|
| `private.ride_tariff_change_log` | No | Explicit restrictive deny-all policy for anon and authenticated; revoke client table grants. |
| `public.ride_tariff_audit_log` | Yes | Explicit restrictive deny-all policy for anon and authenticated; revoke client table grants. |
| `public.ride_tariff_settings` | Yes | Explicit restrictive deny-all policy for anon and authenticated; revoke client table grants. |
| `public.taxi_meter_tariff_audit` | Yes | Explicit restrictive deny-all policy for anon and authenticated; revoke client table grants. |
| `public.taxi_meter_tariffs` | Yes | Explicit restrictive deny-all policy for anon and authenticated; revoke client table grants. |
| `public.taximeter_device_tariff_codes` | Yes | Explicit restrictive deny-all policy for anon and authenticated; revoke client table grants. |

RLS was already enabled and direct client SELECT/INSERT/UPDATE/DELETE privileges were absent. No direct source callers of these table names were found. Existing trusted-server access is unchanged. The private log remains without a direct service_role SELECT grant. Owner/definer access is not replaced by a permissive policy. Restrictive false policies cannot be overridden by subsequently added permissive policies for these client roles.

## Verification and release

- Source comparison: each recreated function retains the original function body except the added caller/role guard. The PR #27 driver suspension and redispatch logic remains intact.
- Exact ACL checks for 13 signatures and RLS/ACL checks for six tables, including retained server SELECT grants.
- Added real SQL body calls under authenticated JWT claims for wrong account roles, a forbidden legacy cancellation call and a cross-driver offer check using the existing fixture.
- The repository CI resets a disposable local Supabase and runs `tests/sql/verify-invariants.sql`. Local Postgres and Supabase CLI are not available in the current agent environment, so these integration tests have not yet been executed here. CI must pass after replay of the reconciled migration history before release.
- Dependency: PR #24 database history, #23 base rules, #26 UI, #27 suspension guard. Reconcile all dependencies and test in a disposable database before applying. Do not merge main, apply the migration remotely, or deploy without the owner's approval.
