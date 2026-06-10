---
name: nextjs-architecture
description: >
  Feature-driven, AI-friendly architecture for Next.js (App Router) projects with
  hard-enforced boundaries via dependency-cruiser, ESLint (eslint-plugin-boundaries),
  knip, strict TypeScript and a ratcheting static-analysis baseline (analyze).
  Use this skill whenever working in a Next.js project: scaffolding a new project,
  adding a new feature/domain, adding components, server actions, queries or
  schemas, refactoring code between folders, reviewing architecture, or when the
  user mentions "feature", "slice", "boundaries", "architecture", "structure",
  "wo gehört das hin", "analyze", "baseline", or asks to set up linting /
  dependency rules / static analysis. Also use it before answering any question
  about where code should live in a Next.js codebase.
when_to_use: >
  Also trigger on failures and error messages of this architecture's toolchain:
  "npm run check" or "npm run analyze" failing or red; dependency-cruiser
  violations (no-circular, app-only-routing, feature-cross-talk-via-index,
  shared-stays-shared, no-orphans, not-to-dev-dep); ESLint boundaries errors
  ("Fremde Features nur über deren index.ts importieren", boundaries/element-types,
  boundaries/entry-point, boundaries/no-unknown-files); knip findings (unused
  exports, unused files, unlisted dependencies); jscpd duplication or
  type-coverage regressions; anything about .analyze-baseline.json. Example
  requests: "richte die Architektur ein", "leg ein neues Feature an", "wo soll
  diese Datei hin", "warum ist check rot", "refactor the app/ pages into features".
compatibility: >
  Requires Bash (Git Bash on Windows) and Node >= 20. Target projects: Next.js
  App Router (root-level layout, no src/), npm/pnpm/yarn/bun.
metadata:
  author: Robert Stelzmann
  version: 2.0.0
---

# Next.js Feature Architecture

Vertical-slice architecture for Next.js (App Router), equally navigable for
humans and AI agents, with **machine-enforced** boundaries and a **ratcheting
quality baseline**. Core idea: predictability beats cleverness — every file's
purpose must be derivable from its path alone; violations fail `npm run check`,
metric regressions fail `npm run analyze`.

## The three layers (root-level, no src/)

```
app/          # Routing ONLY. Thin pages (≤ ~20 lines) that import from features/
features/     # One domain = one slice. All business logic lives here.
shared/       # ui/ (dumb design system), lib/ (db, auth, utils), config/
proxy.ts      # Next.js 16 request interception (formerly middleware.ts)
```

Allowed import directions (enforced by dependency-cruiser + ESLint):

| from \ to  | app | features                  | shared |
|------------|-----|---------------------------|--------|
| `app`      | ✗   | ✓                         | ✓      |
| `features` | ✗   | only via target `index.ts`| ✓      |
| `shared`   | ✗   | ✗                         | ✓      |

Plus: no circular dependencies, no orphan modules, no deep imports into a
foreign feature's internals, no devDependencies in production code.

## Where does code go?

Decision table — apply top-down, first match wins:

| The code is…                                   | It goes to…                          |
|------------------------------------------------|--------------------------------------|
| Route wiring, params parsing, metadata          | `app/**/page.tsx` / `layout.tsx`     |
| Domain logic, domain UI, domain data access     | `features/<domain>/…`                |
| Validation for a domain                         | `features/<domain>/schema.ts` (Zod)  |
| Mutation (`'use server'`)                       | `features/<domain>/server/actions.ts`|
| Read / data access                              | `features/<domain>/server/queries.ts`|
| Reusable UI with **zero** domain knowledge      | `shared/ui/`                         |
| Infrastructure (db client, auth, generic utils) | `shared/lib/`                        |

Naming, schema-first pattern, action/query/page recipes: `references/conventions.md`.

## Workflows

- **Adopt / new project:** `bash scripts/setup.sh <project-root>` — idempotent,
  prints every step, refuses `src/` layouts. Then run `npm run analyze` once and
  **commit `.analyze-baseline.json`**. Migrating an existing codebase: follow
  the playbook in `references/architecture.md` (read it before moving code).
- **New feature:** `bash scripts/new-feature.sh <project-root> <kebab-name>`.
  Fill `schema.ts` FIRST (Zod = single source of truth, types via `z.infer`),
  then queries/actions/components, then README.md; export the public surface
  from `index.ts` — and nothing else.
- **After ANY change:** `npm run check` (hard gate: tsc, eslint, depcruise, knip,
  vitest) must be green before reporting done.
- **Before EVERY commit:** `npm run analyze` (7-analyzer ratchet incl. duplication,
  type coverage, audit). Fails only on regression vs `.analyze-baseline.json`;
  improvements auto-tighten the baseline.
- **On any failure:** `references/enforcement.md` maps every rule and metric to
  its fix. Never fix a violation by weakening a config or the baseline.

## Hard rules (non-negotiable)

- Never put business logic in `app/`. Pages compose, they don't compute.
- Never import a foreign feature's internals — only its `index.ts`. If two
  features import each other, the slice boundary is wrong: extract a third
  feature or move shared parts to `shared/`.
- Never export internals from `index.ts` "just to make a test pass".
- Validate every Server Action input with the feature's Zod schema at the boundary.
- Never weaken `.analyze-baseline.json`, the configs, or a quality budget to
  get green. Exceptions require explicit human sign-off.

## Bundled resources

- `references/architecture.md` — directory spec, layer contracts, migration playbook
- `references/conventions.md` — naming + code recipes
- `references/enforcement.md` — rule/metric → error → fix; ratchet semantics
- `assets/configs/` — drop-in configs (`eslint.architecture.mjs` is spreadable into existing flat configs)
- `assets/scripts/analyze.mjs` — ratchet orchestrator (copied to `<project>/scripts/`)
- `assets/template-feature/` — clonable `_template` slice
- `scripts/` — `setup.sh`, `new-feature.sh`, `check-architecture.sh` (CI variant of `npm run check`)
