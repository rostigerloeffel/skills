# Enforcement Reference

Every architecture rule is enforced by a tool. This file maps rule → error →
correct fix. NEVER fix a violation by deleting or weakening a rule, and NEVER
edit `.analyze-baseline.json` by hand.

## The two gates

### `npm run check` — hard red/green gate

```
tsc --noEmit          → type errors
eslint .              → boundaries + quality budgets + code style
depcruise app features shared → dependency graph rules
knip                  → dead exports, unused files & deps
vitest run            → tests
```

Run after every change set. All five must be green.

### `npm run analyze` — ratcheting metric suite

`scripts/analyze.mjs` runs 7 analyzers **in parallel** and classifies every
metric against two thresholds:

| Metric | Guideline (aspirational) | Source |
|---|---|---|
| ESLint errors / warnings | 0 / 0 | eslint |
| Security findings (`security/*`, `no-unsanitized/*`) | 0 | eslint |
| tsc errors | 0 | tsc (`tsconfig.build.json` if present) |
| Type coverage % | ≥ 99 | type-coverage |
| Unused files / exports / deps | 0 | knip |
| Circular deps / dep rule errors | 0 | dependency-cruiser |
| Duplicated lines % | ≤ 1 | jscpd |
| Audit high / critical (prod deps) | 0 | npm/pnpm audit |

Semantics:

- **PASS** — metric meets the guideline.
- **WARN** — misses the guideline but is not worse than `.analyze-baseline.json`.
- **FAIL** — regressed past the baseline. `analyze` exits 1.

Improvements auto-ratchet the baseline tighter (the script rewrites
`.analyze-baseline.json`; commit it). The guideline numbers are targets; the
baseline is the hard gate. The baseline can never loosen — if `analyze` fails,
fix the code, not the baseline.

## dependency-cruiser rules (`.dependency-cruiser.cjs`)

| Rule name | Meaning | Fix |
|---|---|---|
| `no-circular` | Circular dependency anywhere | Break the cycle: extract shared part to `shared/` or a new feature; invert via props/callbacks |
| `app-only-routing` | `app/` imports something other than `features`/`shared`/`app` siblings | Move the logic into the owning feature, import from its `index.ts` |
| `features-no-app` | A feature imports from `app/` | Pass route data via props; put route constants in `shared/config/routes.ts` |
| `feature-cross-talk-via-index` | Feature A imports Feature B's internals | Import from `@/features/b` (its `index.ts`). If the export is missing, decide deliberately whether to widen B's public API |
| `shared-stays-shared` | `shared/` imports from `features/` or `app/` | The code in `shared` is actually feature code — move it into the feature |
| `no-template-import` | Something imports `features/_template` | Scaffold a real feature with `scripts/new-feature.sh`; never import the template |
| `no-orphans` | File reachable from nowhere | Delete it, or wire it up. Dead code confuses agents |
| `not-to-dev-dep` | Production code imports a devDependency | Move the package to `dependencies` (if it genuinely ships) or remove the import |

Server code in client bundles is prevented mechanically, not by a graph rule:
`server/queries.ts` starts with `import 'server-only'`, which makes any client
import a build error.

Debugging the graph: `npx depcruise app features shared --config .dependency-cruiser.cjs --output-type err-long`
Visualize: `npx depcruise app features shared --config .dependency-cruiser.cjs --output-type dot | dot -T svg > deps.svg`

## ESLint (`eslint.config.mjs` + `eslint.architecture.mjs`)

The architecture rules live in `eslint.architecture.mjs` so they can be spread
into a pre-existing flat config. `eslint-plugin-boundaries` mirrors the layer
matrix in the editor (instant feedback while an agent edits, before depcruise runs):

- `boundaries/element-types` — disallow-by-default matrix: app→{features,shared},
  features→{shared, features-via-entry}, shared→shared, proxy→shared.
- `boundaries/entry-point` — foreign features only via `index.ts`.
- `boundaries/no-unknown-files` — every file under `app/`, `features/`, `shared/`
  must belong to a registered element type. A file ESLint can't classify is in
  the wrong place.

Fixes are identical to the depcruise table above (same matrix, two enforcers:
ESLint for in-editor speed, depcruise for graph-level rules like cycles).

### Quality budgets

| Rule | Limit | Fix |
|---|---|---|
| `complexity` | ≤ 10 | Extract functions; replace nested conditionals with early returns or lookup tables |
| `sonarjs/cognitive-complexity` | ≤ 15 | Same — flatten nesting, name intermediate steps |
| `max-depth` | ≤ 3 | Early returns, extract inner loops |
| `max-params` | ≤ 4 | Pass an options object |
| `max-lines-per-function` / `max-lines` | ≤ 200 / ≤ 400 | Split by responsibility |
| `unicorn/filename-case` | kebab-case | Rename the file (PascalCase component name stays, filename is kebab-case) |
| `security/*`, `no-unsanitized/*` | 0 findings | Fix the sink (sanitize, validate, avoid dynamic paths) — these also feed the `securityFindings` analyze metric |

Tests, `e2e/` and `scripts/` are exempt from size/duplication budgets;
`scripts/` additionally from `max-depth` and the fs-path security rule.

If you add a legitimate new element type (e.g. `jobs/`): register it in
`.dependency-cruiser.cjs` AND `eslint.architecture.mjs` in the same commit,
with explicit allowed targets.

## knip (`knip.json`)

Knip treats `app/**` (Next.js plugin), `proxy.ts`/`middleware.ts`, each
feature's `index.ts`, tests and `scripts/` as entry points. Findings:

| Finding | Fix |
|---|---|
| Unused file | Delete it (likely a leftover from refactoring) |
| Unused export in `index.ts` | Remove from public API — exports are contracts |
| Unused export inside a feature | Remove the `export` keyword or delete the code |
| Unused dependency | `npm uninstall <pkg>` |
| Unlisted dependency | `npm install <pkg>` — never rely on transitive deps |

knip findings are not noise. Dead exports widen the surface an agent must
consider; keep the surface exact.

## jscpd (`.jscpd.json`)

Duplicated blocks ≥ 10 lines / 70 tokens count toward `duplicationPct`.
Fix: extract the shared piece — into `shared/lib`/`shared/ui` if it is
domain-free, into the owning feature otherwise. Never copy-paste across
features to avoid an import; widen the feature's `index.ts` deliberately.

## type-coverage (`package.json#typeCoverage`)

Counts the percentage of expressions with a known (non-`any`) type.
Fix: type the expression — schema-derived types (`z.infer`), generics, or
explicit annotations. Never cast through `any`/`unknown` to silence it.

## npm/pnpm audit

`analyze` counts high/critical vulnerabilities in production dependencies.
Fix: upgrade the affected package. `overrides`/`resolutions` entries are a
last resort and require explicit human sign-off.

## TypeScript strictness (`tsconfig` additions)

`strict: true`, `noUncheckedIndexedAccess: true`,
`noFallthroughCasesInSwitch: true`, `noImplicitOverride: true`,
`verbatimModuleSyntax: true` (forces `import type`, keeps server code out of
client bundles).

Never use `as any` / `@ts-expect-error` to silence a boundary symptom — the
type error usually indicates a schema/type drift; fix the schema.

## Legitimate config changes (exhaustive list)

1. Registering a new top-level element type (rare; document in CLAUDE.md).
2. Adding a new external-consumer route under `app/api/` to knip entries
   (handled automatically by the Next.js knip plugin).
3. Tool version bumps.

Everything else — especially adding `pathNot` exceptions to depcruise rules,
`ignore` entries to knip, relaxing a quality budget, or hand-editing
`.analyze-baseline.json` to "get the build green" — requires explicit human
sign-off. State the trade-off and ask first.
