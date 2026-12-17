import { pathToFileURL } from "node:url";

// The certificate fingerprint is PUBLIC certificate metadata, not a private key.
// Generate a candidate file locally only; never publish an unverified association.
export function makeAssetLinks(packageName, fingerprints) {
  if (!/^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/.test(packageName)) {
    throw new Error("Provide the approved Android application ID.");
  }
  if (!Array.isArray(fingerprints) || fingerprints.length === 0 || fingerprints.some(value => !/^([0-9a-f]{2}:){31}[0-9a-f]{2}$/i.test(value))) {
    throw new Error("Provide verified SHA-256 signing certificate fingerprint(s), separated into 32 hex byte pairs.");
  }
  return [{
    relation: ["delegate_permission/common.handle_all_urls"],
    target: {
      namespace: "android_app",
      package_name: packageName,
      sha256_cert_fingerprints: [...new Set(fingerprints.map(value => value.toUpperCase()))],
    },
  }];
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [, , packageName, ...fingerprints] = process.argv;
  try {
    process.stdout.write(JSON.stringify(makeAssetLinks(packageName, fingerprints), null, 2) + "\n");
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
