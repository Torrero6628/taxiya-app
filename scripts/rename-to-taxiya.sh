#!/usr/bin/env bash
# One-step rename cercoya-app -> taxiya-app and removal of the Cercoya name. Run from the repository root,
# on a fresh branch, only after all other PRs are merged. Old applied migrations keep their historic comments.
set -euo pipefail

[ -d cercoya-app ] || { echo "cercoya-app/ not found. Run from the repository root."; exit 1; }
[ ! -e taxiya-app ] || { echo "taxiya-app/ already exists."; exit 1; }

git mv cercoya-app taxiya-app

# The "do not use Cercoya" reminder is no longer needed once the name is gone: delete it, do not rewrite it.
sed -i -E "s# ?No utilizar CERCOYA ni Cerkoya como nombre del producto\.##" README.md

# Paths and names in tooling and docs (never in supabase/migrations: applied history stays untouched).
files=$(git ls-files .github .devcontainer README.md taxiya-app/README.md taxiya-app/docs docs mobile 2>/dev/null | grep -v 'package-lock.json' || true)
for f in $files; do
  [ -f "$f" ] || continue
  sed -i -e 's#cercoya-app#taxiya-app#g' -e 's#CERCOYA#TAXIYA#g' -e 's#Cercoya#Taxiya#g' -e 's#cercoya#taxiya#g' "$f"
done
if [ -f taxiya-app/package.json ]; then sed -i 's#"name": "cercoya[^"]*"#"name": "taxiya-app"#' taxiya-app/package.json; fi

echo "--- remaining mentions (expected: only two comments in old migrations) ---"
git grep -I -i -n "cercoya\|cerkoya" -- . ':!*/package-lock.json' || echo "none"
