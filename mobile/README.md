# TAXIYA mobile shell (Android and iPhone)

Native app container (Capacitor) that opens the live site `https://taxiya.es`. The web app stays in `cercoya-app/`; one site update reaches web and apps together. This folder has no keys and must never get any.

## Android test file without a computer
GitHub → Actions → "Android test build (APK)" → Run workflow. After about 10 minutes download `taxiya-debug-apk` from the run page and install it on a phone (allow installs from unknown sources). This is a test file, not for the store.

## Icons
Source images are in `mobile/assets/` (made from `store-assets/`). `npx capacitor-assets generate --android --ios --iconBackgroundColor '#AA151B' --splashBackgroundColor '#AA151B'` writes every icon and splash size into the native projects. The Android test workflow does this automatically.

## Store builds (need signing keys, done later and kept only in GitHub/Apple/Google secret storage)
- Google Play: `npx cap add android`, release build signed with an upload key, upload the `.aab` in Play Console.
- App Store: needs a Mac with Xcode and an Apple Developer account. `npx cap add ios`, then archive in Xcode.

## Open risks
- Apple guideline 4.2 can reject apps that are only a website. Before submitting, add native value: location in background-safe form, push notifications for ride status, native sharing. Plan these as the next step.
- The shell depends on the site being online; `www/index.html` is the offline message.
- Payments stay on Stripe web checkout (allowed for real-world services such as rides).
- Privacy policy URL and in-app account deletion are required by both stores (see `docs/STORE_READINESS.md`).
