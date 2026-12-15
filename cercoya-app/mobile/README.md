# TAXIYA mobile workspace

Capacitor wrapper for the TAXIYA web application.

- App ID: `es.taxiya.app`
- Display name: `TAXIYA`
- Android and iOS projects are generated in CI from the pinned Capacitor 8.7.1 toolchain.
- The native shell loads the canonical HTTPS site at `https://taxiya.es`; `www` is a local recovery page only.
- Android CI creates a debug APK for device testing.
- iOS CI creates an unsigned device archive and a simulator build. An unsigned device app cannot be installed on a physical iPhone; Apple signing and provisioning are still required.

Build locally:

```sh
npm install
npx cap add android
npx cap add ios
```

Do not publish a store release until domain, authentication redirects, payment flows, location permissions, privacy disclosures, signing, and real-device QA have been verified.
