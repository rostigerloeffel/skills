#!/usr/bin/env bash
# check-architecture.sh — runs the full architecture check pipeline.
# Same as `pnpm check`, usable standalone (e.g. in CI or a Claude Code hook).
# Usage: bash scripts/check-architecture.sh [project-root]
set -uo pipefail

PROJECT="${1:-.}"
cd "$PROJECT"

PASS=0; FAIL=0
run() {
  local label="$1"; shift
  echo ""
  echo "=== $label ==="
  if "$@"; then echo "--- $label: OK"; PASS=$((PASS+1));
  else echo "--- $label: FAILED"; FAIL=$((FAIL+1)); fi
}

run "TypeScript (tsc --noEmit)"          npx tsc --noEmit
run "ESLint (boundaries + style)"        npx eslint .
run "dependency-cruiser (import graph)"  npx depcruise src --config .dependency-cruiser.cjs
run "knip (dead code & deps)"            npx knip
run "vitest (tests)"                     npx vitest run

echo ""
echo "==================================="
echo " Result: $PASS passed, $FAIL failed"
echo "==================================="
if [ "$FAIL" -gt 0 ]; then
  echo "Fix guide: references/enforcement.md in the nextjs-architecture skill."
  echo "Never fix violations by weakening configs."
  exit 1
fi
