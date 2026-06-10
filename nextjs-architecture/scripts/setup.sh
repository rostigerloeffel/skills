#!/usr/bin/env bash
# setup.sh — installs the nextjs-architecture toolchain into a Next.js project.
# Usage: bash scripts/setup.sh <project-root>
set -euo pipefail

PROJECT="${1:?Usage: setup.sh <project-root>}"
SKILL_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
export SKILL_DIR

cd "$PROJECT"
[ -f package.json ] || { echo "ERROR: no package.json in $PROJECT"; exit 1; }

# Detect package manager
if [ -f pnpm-lock.yaml ]; then PM="pnpm"; ADD="pnpm add -D";
elif [ -f yarn.lock ]; then PM="yarn"; ADD="yarn add -D";
elif [ -f bun.lockb ] || [ -f bun.lock ]; then PM="bun"; ADD="bun add -d";
else PM="npm"; ADD="npm install -D"; fi
echo "==> Package manager: $PM"

echo "==> Installing dev dependencies"
$ADD dependency-cruiser eslint-plugin-boundaries knip vitest server-only zod @eslint/eslintrc

echo "==> Copying configs"
for f in .dependency-cruiser.cjs knip.json vitest.config.ts; do
  if [ -e "$f" ]; then echo "    skip $f (exists) — compare with $SKILL_DIR/assets/configs/$f"; \
  else cp "$SKILL_DIR/assets/configs/$f" .; echo "    + $f"; fi
done
if [ -e eslint.config.mjs ]; then
  echo "    skip eslint.config.mjs (exists) — merge boundaries rules from $SKILL_DIR/assets/configs/eslint.config.mjs manually"
else
  cp "$SKILL_DIR/assets/configs/eslint.config.mjs" .
  echo "    + eslint.config.mjs"
fi

echo "==> Creating src/features/_template"
mkdir -p src/features src/shared/ui src/shared/lib src/shared/config
if [ -d src/features/_template ]; then echo "    skip (exists)";
else cp -r "$SKILL_DIR/assets/template-feature" src/features/_template; echo "    + src/features/_template"; fi

echo "==> Merging package.json scripts (check, check:deps, check:dead)"
node - << 'NODE'
const fs = require('fs');
const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
pkg.scripts = pkg.scripts || {};
const add = {
  'check': 'tsc --noEmit && eslint . && npm run check:deps && npm run check:dead && vitest run',
  'check:deps': 'depcruise src --config .dependency-cruiser.cjs',
  'check:dead': 'knip',
};
for (const [k, v] of Object.entries(add)) {
  if (pkg.scripts[k] && pkg.scripts[k] !== v) console.log(`    skip scripts.${k} (exists): ${pkg.scripts[k]}`);
  else { pkg.scripts[k] = v; console.log(`    + scripts.${k}`); }
}
fs.writeFileSync('package.json', JSON.stringify(pkg, null, 2) + '\n');
NODE

echo "==> Merging tsconfig strictness"
node - << 'NODE'
const fs = require('fs');
if (!fs.existsSync('tsconfig.json')) { console.log('    skip (no tsconfig.json — run next dev once first)'); process.exit(0); }
// tsconfig may contain comments; strip line/block comments conservatively
const raw = fs.readFileSync('tsconfig.json', 'utf8');
const stripped = raw.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
const ts = JSON.parse(stripped);
const want = JSON.parse(fs.readFileSync(process.env.SKILL_DIR + '/assets/configs/tsconfig.strict.json', 'utf8')).compilerOptions;
ts.compilerOptions = ts.compilerOptions || {};
for (const [k, v] of Object.entries(want)) {
  if (k === 'paths') { ts.compilerOptions.paths = { ...(ts.compilerOptions.paths||{}), ...v }; continue; }
  if (ts.compilerOptions[k] === undefined) { ts.compilerOptions[k] = v; console.log(`    + ${k}`); }
}
fs.writeFileSync('tsconfig.json', JSON.stringify(ts, null, 2) + '\n');
NODE

echo "==> CLAUDE.md"
if [ -f CLAUDE.md ]; then
  if grep -q "nextjs-architecture" CLAUDE.md; then echo "    skip (already contains architecture rules)";
  else printf '\n\n' >> CLAUDE.md; cat "$SKILL_DIR/assets/CLAUDE.md.template" >> CLAUDE.md; echo "    appended architecture rules"; fi
else
  cp "$SKILL_DIR/assets/CLAUDE.md.template" CLAUDE.md
  echo "    + CLAUDE.md"
fi

echo ""
echo "Done. Next steps:"
echo "  1. $PM run check          # expect violations in an existing codebase — that's the migration map"
echo "  2. bash $SKILL_DIR/scripts/new-feature.sh . <feature-name>"
