# TAXIYA — Technical test matrix

## Automated checks currently in CI

The Node test suite uses mocked Supabase, Google Maps and Stripe responses. It does not create real trips or charge cards.

Current coverage:
1. Taxi booking ownership and idempotent request identifier.
2. VTC server-side route pricing and signed quote conversion.
3. Stripe Checkout platform fee 5% / driver transfer 95%.
4. Reuse of an open Checkout Session to avoid a second payable session.
5. Stripe webhook signature verification and duplicate-event idempotency.
6. Technical map coverage: 52 territories (50 provinces plus Ceuta and Melilla).
7. Nearby map: only verified Taxi vehicles are returned; VTC location is hidden before contract.
8. Unsupported province rejected before location query.
9. Driver document upload rejects a spoofed PDF signature.
10. Driver re-submission disables the vehicle before creating a new review record.
11. Vehicle approval is blocked until local compliance is confirmed.
12. Unconfirmed/non-allowlisted users cannot approve vehicles.
13. VTC map selection does not query pre-contract vehicle locations.
14. Tampered VTC quote cannot create a trip.
15. Invalid GPS coordinates are rejected.
16. Reverse-geocoded province mismatch blocks booking.
17. Commission and Taxi/VTC document policy are centrally configured.

The CI workflow runs the test suite, ESLint, TypeScript and Next.js production build. The 17-test result above is historical. See the current PR checks and the newer focused regression tests; do not treat a historical run as proof of the current stack.

## Production database checks

- Supabase migrations are applied by the repository's migration workflow.
- Payment ledger constraint enforces a 5% commission basis-point value and exact fee/payout split.
- Partial refunds have a distinct ledger state.
- Service-role execution is required for the refund-recording RPC.
- Driver documents are stored in a private bucket.
- Driver approval requires the service-specific document set and a local compliance confirmation.
- GPS dispatch uses fresh location data, same-province and same-service matching, and a 25 km acceptance radius.

## Not yet proven; requires dedicated test data or external systems

- End-to-end passenger/driver registration with real Auth users.
- Real database trip lifecycle: request → offer → accept → driver arriving → in progress → completion and fare settlement.
- Concurrent driver acceptance and dispatch race tests against a disposable Supabase test database.
- Real device GPS permission, background/foreground behaviour, accuracy, battery and reconnect handling.
- Google Geocoding and Routes API key restrictions, quotas, billing and live route accuracy.
- VTC tariff values and regulatory review for every launch province.
- Stripe test-mode Checkout, Connect onboarding, payouts, webhook delivery/retries, refunds and chargebacks using Stripe test cards.
- Taximeter hardware/gateway HMAC signing, timestamp/replay handling, device key rotation and manufacturer certification.
- Map tile provider commercial terms, capacity, availability and attribution.
- Vercel production deployment, environment variables, domain, TLS and production health endpoint.
- GDPR/privacy/terms publication, processor agreements, retention/DPIA review and Spanish transport-law sign-off.

A passing mocked test is not a real Stripe transaction or a live GPS field test. Keep those release gates separate.

## Supabase security and performance advisor review

The current read-only review identified **13 authenticated-callable SECURITY DEFINER RPCs** and six RLS tables with no policies. See `../../docs/RPC_SECURITY_AUDIT.md` and draft PR #28 for the full decisions, caller-role hardening, ACL changes and integration test requirements. The proposed migration has not been applied to production. Re-run the advisor after applying an approved migration.

The performance advisor reports unused indexes because the production business tables currently contain zero profiles, vehicles, documents, trips, payments and GPS rows. These indexes are retained for the expected dispatch, trip-history and review queries; do not remove them based on an empty-database usage sample.


Mobile packaging and required real-device acceptance: see `../mobile/README.md`. Store icon candidates and draft localized listing copy are prepared; native builds and screenshots remain pending.
