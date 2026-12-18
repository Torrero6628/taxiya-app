# TAXIYA — localization review (2026-12-17)

This PR addresses the concrete defects found in the global footer, legal pages and administration support inbox. Existing passenger support already has the four language dictionaries, category labels, statuses and localized rate-limit/duplicate messages. Its original anti-spam implementation is unchanged. The global footer now exposes the support link in the currently selected language, and the admin inbox localizes request status, categories, user roles, dates and errors while leaving auth/RLS, requests and state identifiers unchanged.

## Completed
- es/en/fr/ru legal footer incl. accessible navigation label and HTML language.
- All sections of terms and privacy notice, including unpublished status and legal-review requirement.
- Removed the literal escaped newline from the terms page and legal checklist.
- The existing server publication gate still requires operator fields, document version and legal review approval. Do not enable it until all translations and the legal model have been reviewed by counsel.
- Updated outdated 16-province documentation to reflect the 52-territory technical target and explicitly marked individual Taxi/VTC rules as requiring lawyer review.
- Four-language administration support inbox, including translated errors without exposing raw fetch errors.

## Verification
- 10 focused data and publication-gate tests passed under Node locally. They test language bundles, section counts, placeholder handling, unchanged financial wording, publication conditions and support-inbox enumeration parity. This is not a browser or database integration test.
- Full Next build, type-check, lint and browser UI verification still required in CI/on an approved test deployment.
- The passenger support page already has category and status translations. Its backend anti-spam enforcement is covered by the separate #26 changes; no new anti-spam or rate limit logic is introduced here.
- There is still Spanish-only copy in other admin screens (verification, payments, taximeters and the driver suspension screen from #26), English-only beta-access copy, and a broader user-facing error/translation audit is still needed. Do not describe every screen as completely translated. Coordinate the suspension page with the author to avoid duplicate work.
- Real Android/iOS device installation, GPS, exact pickup, map and QR scanning remain unverified. No deployment, publishing or production change was made.
