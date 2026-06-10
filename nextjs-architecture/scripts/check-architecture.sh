#!/usr/bin/env bash
# check-architecture.sh — runs the full architecture check pipeline.
# Same as `npm run check`, usable standalone (e.g. in CI or a Claude Code hook).
# Usage: bash scripts/check-architecture.sh [project-root]
set -uo pipefail

PROJECT="${1:-.}"
cd "$PROJECT"

# Auto-detect cruisable source dirs (root-level layout; src/ as legacy fallback).
if [ -d src ]; then DIRS="src";
else
  DIRS=""
  for d in app features modules shared components lib; do
    [ -d "$d" ] && DIRS="$DIRS $d"
  done
fi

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
# shellcheck disable=SC2086  # DIRS is intentionally word-split
run "dependency-cruiser (import graph)"  npx depcruise $DIRS --config .dependency-cruiser.cjs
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
echo "Hint: run 'node scripts/analyze.mjs' for the full metric ratchet (duplication, type coverage, audit)."
