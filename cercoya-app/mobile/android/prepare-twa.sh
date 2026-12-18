#!/usr/bin/env bash
# Generate an Android Trusted Web Activity from the approved, deployed PWA.
# Run interactively only on a development machine with Bubblewrap and Android SDK.
# This script neither installs packages nor deploys/uploads an application.
set -euo pipefail
if ! command -v bubblewrap >/dev/null 2>&1; then
  printf '%s\n' "Install the reviewed Bubblewrap CLI and SDK on the build machine first." >&2
  exit 1
fi
parent="$(cd "$(dirname "$0")" && pwd)"
out="$parent/generated"
if [ -e "$out" ]; then
  printf '%s\n' "Generated project already exists; refusing to overwrite it." >&2
  exit 1
fi
printf '%s\n' "Check that the canonical HTTPS deployment is approved and serves the real TAXIYA PWA manifest." "Proposed application ID: es.taxiya.app (confirm availability/ownership; reuse any existing ID)." "Keep the signing keystore and passwords outside the repository."
read -r -p "Generate the Android TWA locally (type GENERATE_TAXIYA_TWA)? " approval
[ "$approval" = GENERATE_TAXIYA_TWA ] || exit 1
mkdir "$out"
cd "$out"
bubblewrap init --manifest=https://taxiya.es/manifest.webmanifest
printf '%s\n' "Project generation completed. Review the generated manifest, package ID and signing setup before running bubblewrap build. Nothing uploaded."
