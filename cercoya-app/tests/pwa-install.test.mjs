import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { canUseInstallPrompt, detectInstallPlatform, isInstalledWebApp } from "../lib/pwa-install.ts";

test("mobile install platform handles iPhones, iPad desktop user agent, Android and desktop", () => {
  assert.equal(detectInstallPlatform("Mozilla iPhone Safari", "iPhone", 5), "ios");
  assert.equal(detectInstallPlatform("Mozilla Macintosh Safari", "MacIntel", 5), "ios");
  assert.equal(detectInstallPlatform("Mozilla Android Chrome", "Linux", 5), "android");
  assert.equal(detectInstallPlatform("Mozilla Macintosh Safari", "MacIntel", 0), "desktop");
});

test("standalone mode accepts the Safari legacy property or display-mode media query", () => {
  assert.equal(isInstalledWebApp(false, true), true);
  assert.equal(isInstalledWebApp(true, false), true);
  assert.equal(isInstalledWebApp(false, undefined), false);
});

test("native prompt is only for the current supported device", () => {
  assert.equal(canUseInstallPrompt("android", "android", true), true);
  assert.equal(canUseInstallPrompt("desktop", "desktop", true), true);
  assert.equal(canUseInstallPrompt("ios", "ios", true), false);
  assert.equal(canUseInstallPrompt("desktop", "android", true), false);
  assert.equal(canUseInstallPrompt("android", "android", false), false);
});

test("PWA and store PNG assets have the expected dimensions and the QR is local", () => {
  const assets = [
    ["../public/taxiya-install-qr.png", 420],
    ["../public/taxiya-maskable-512.png", 512],
    ["../mobile/store-assets/google-play-512.png", 512],
    ["../mobile/store-assets/app-store-1024.png", 1024],
  ];
  for (const [file, side] of assets) {
    const png = readFileSync(new URL(file, import.meta.url));
    assert.equal(png.subarray(1,4).toString(), "PNG");
    assert.equal(png.readUInt32BE(16), side);
    assert.equal(png.readUInt32BE(20), side);
  }
  const qr = readFileSync(new URL("../app/components/DownloadQr.tsx", import.meta.url), "utf8");
  assert.match(qr, /src="\/taxiya-install-qr\.png"/);
  assert.doesNotMatch(qr, /qrserver\.com/);
});

test("Digital Asset Links candidate rejects invalid package/fingerprint and normalizes verified input", async () => {
  const { makeAssetLinks } = await import("../mobile/android/assetlinks.mjs");
  const fingerprint = Array(32).fill("a1").join(":");
  assert.throws(() => makeAssetLinks("invalid", [fingerprint]));
  assert.throws(() => makeAssetLinks("es.taxiya.app", ["fake"]));
  assert.deepEqual(makeAssetLinks("es.taxiya.app", [fingerprint, fingerprint.toUpperCase()])[0].target.sha256_cert_fingerprints, [fingerprint.toUpperCase()]);
});

test("store listing drafts include all four languages and concise names", () => {
  const data = JSON.parse(readFileSync(new URL("../mobile/store-listings.draft.json", import.meta.url), "utf8"));
  assert.match(data.status, /DRAFT/);
  assert.deepEqual(Object.keys(data.languages).sort(), ["en","es","fr","ru"]);
  for (const locale of Object.values(data.languages)) {
    assert.equal(locale.name, "TAXIYA");
    assert.ok(locale.subtitle.length <= 30);
    assert.ok(locale.shortDescription.length <= 80);
    assert.ok(locale.description.trim().length > 100);
  }
});
