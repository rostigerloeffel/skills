#!/usr/bin/env bash
# setup.sh — installs the nextjs-architecture toolchain into a Next.js project.
# Usage: bash scripts/setup.sh <project-root>
set -euo pipefail

PROJECT="${1:?Usage: setup.sh <project-root>}"
SKILL_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
export SKILL_DIR

cd "$PROJECT"
[ -f package.json ] || { echo "ERROR: no package.json in $PROJECT"; exit 1; }
[ -d src ] && { echo "ERROR: this skill uses a root-level layout (app/, features/, shared/) — found src/. Move src/* to the project root first (create-next-app: answer 'No' to src/)."; exit 1; }

# Detect package manager
if [ -f pnpm-lock.yaml ]; then PM="pnpm"; ADD="pnpm add -D"; RUN="pnpm run";
elif [ -f yarn.lock ]; then PM="yarn"; ADD="yarn add -D"; RUN="yarn";
elif [ -f bun.lockb ] || [ -f bun.lock ]; then PM="bun"; ADD="bun add -d"; RUN="bun run";
else PM="npm"; ADD="npm install -D"; RUN="npm run"; fi
export RUN
echo "==> Package manager: $PM"

echo "==> Installing dev dependencies"
$ADD dependency-cruiser eslint-plugin-boundaries knip vitest server-only zod \
  jscpd type-coverage eslint-plugin-sonarjs eslint-plugin-security \
  eslint-plugin-no-unsanitized eslint-plugin-unicorn

echo "==> Copying configs"
for f in .dependency-cruiser.cjs knip.json vitest.config.ts .jscpd.json eslint.architecture.mjs; do
  if [ -e "$f" ]; then echo "    skip $f (exists) — compare with $SKILL_DIR/assets/configs/$f"; \
  else cp "$SKILL_DIR/assets/configs/$f" .; echo "    + $f"; fi
done
if [ -e eslint.config.mjs ]; then
  if grep -q "eslint.architecture" eslint.config.mjs; then
    echo "    skip eslint.config.mjs (already wired)"
  else
    echo "    ! eslint.config.mjs exists — wire the architecture rules manually:"
    echo "        import architecture from './eslint.architecture.mjs';"
    echo "        // ...and spread ...architecture into the exported config array."
  fi
else
  cp "$SKILL_DIR/assets/configs/eslint.config.mjs" .
  echo "    + eslint.config.mjs"
fi

echo "==> Copying scripts/analyze.mjs"
mkdir -p scripts
if [ -e scripts/analyze.mjs ]; then echo "    skip (exists) — compare with $SKILL_DIR/assets/scripts/analyze.mjs";
else cp "$SKILL_DIR/assets/scripts/analyze.mjs" scripts/; echo "    + scripts/analyze.mjs"; fi

echo "==> Creating features/_template"
mkdir -p features shared/ui shared/lib shared/config
if [ -d features/_template ]; then echo "    skip (exists)";
else cp -r "$SKILL_DIR/assets/template-feature" features/_template; echo "    + features/_template"; fi

echo "==> Merging package.json (scripts + typeCoverage)"
node - << 'NODE'
const fs = require('fs');
const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
const run = process.env.RUN;
pkg.scripts = pkg.scripts || {};
const add = {
  'check': `tsc --noEmit && eslint . && ${run} check:deps && ${run} check:dead && vitest run`,
  'check:deps': 'depcruise app features shared --config .dependency-cruiser.cjs',
  'check:dead': 'knip',
  'analyze': 'node scripts/analyze.mjs',
};
for (const [k, v] of Object.entries(add)) {
  if (pkg.scripts[k] && pkg.scripts[k] !== v) console.log(`    skip scripts.${k} (exists): ${pkg.scripts[k]}`);
  else { pkg.scripts[k] = v; console.log(`    + scripts.${k}`); }
}
if (pkg.typeCoverage) {
  console.log('    skip typeCoverage (exists)');
} else {
  pkg.typeCoverage = {
    atLeast: 99,
    strict: true,
    detail: false,
    ignoreCatch: true,
    ignoreFiles: ['.next/**', '**/*.test.ts', '**/*.test.tsx', 'e2e/**', 'scripts/**', 'features/_template/**'],
  };
  console.log('    + typeCoverage');
}
fs.writeFileSync('package.json', JSON.stringify(pkg, null, 2) + '\n');
NODE

echo "==> Merging tsconfig strictness"
node - << 'NODE'
const fs = require('fs');
if (!fs.existsSync('tsconfig.json')) { console.log('    skip (no tsconfig.json — run next dev once first)'); process.exit(0); }
// tsconfig is JSONC (comments, trailing commas) AND contains /* in globs
// ("@/*", "**/*.ts") — naive comment-stripping corrupts it. Try strict JSON
// first, then fall back to evaluating it as a JS object literal.
const raw = fs.readFileSync('tsconfig.json', 'utf8');
let ts;
try { ts = JSON.parse(raw); }
catch { ts = new Function('return (' + raw + ')')(); }
const want = JSON.parse(fs.readFileSync(process.env.SKILL_DIR + '/assets/configs/tsconfig.strict.json', 'utf8')).compilerOptions;
ts.compilerOptions = ts.compilerOptions || {};
for (const [k, v] of Object.entries(want)) {
  if (k === 'paths') { ts.compilerOptions.paths = { ...(ts.compilerOptions.paths||{}), ...v }; continue; }
  if (ts.compilerOptions[k] === undefined) { ts.compilerOptions[k] = v; console.log(`    + ${k}`); }
}
fs.writeFileSync('tsconfig.json', JSON.stringify(ts, null, 2) + '\n');
NODE

echo "==> .gitignore (analyze artifacts)"
for line in "reports/" ".type-coverage/"; do
  if grep -qxF "$line" .gitignore 2>/dev/null; then echo "    skip $line (present)";
  else echo "$line" >> .gitignore; echo "    + $line"; fi
done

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
echo "  1. $RUN check            # hard gate — expect violations in an existing codebase"
echo "  2. $RUN analyze          # ratchet suite — first run writes .analyze-baseline.json (COMMIT it)"
echo "  3. bash $SKILL_DIR/scripts/new-feature.sh . <feature-name>"
