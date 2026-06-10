---
name: nextjs-architecture
description: >
  Feature-driven, AI-friendly architecture for Next.js (App Router) projects with
  hard-enforced boundaries via dependency-cruiser, ESLint (eslint-plugin-boundaries),
  knip and strict TypeScript. Use this skill whenever working in a Next.js project:
  scaffolding a new project, adding a new feature/domain, adding components, server
  actions, queries or schemas, refactoring code between folders, reviewing
  architecture, or when the user mentions "feature", "slice", "boundaries",
  "architecture", "structure", "wo gehört das hin", or asks to set up linting /
  dependency rules. Also use it before answering any question about where code
  should live in a Next.js codebase.
---

# Next.js Feature Architecture

Encodes a vertical-slice architecture for Next.js (App Router) that is equally
navigable for humans and AI agents, with **machine-enforced** boundaries.

Core idea: **predictability beats cleverness**. Every file's purpose must be
derivable from its path alone. Violations must fail `pnpm check`, not rely on
discipline.

## The three layers

```
src/
├── app/          # Routing ONLY. Thin pages (≤ ~20 lines) that import from features/
├── features/     # One domain = one slice. All business logic lives here.
└── shared/       # ui/ (dumb design system), lib/ (db, auth, utils), config/
```

Allowed import directions (enforced by dependency-cruiser + ESLint):

| from \ to  | app | features                  | shared |
|------------|-----|---------------------------|--------|
| `app`      | ✗   | ✓                         | ✓      |
| `features` | ✗   | only via target `index.ts`| ✓      |
| `shared`   | ✗   | ✗                         | ✓      |

Plus: no circular dependencies, no orphan modules, no deep imports into a
foreign feature's internals.

## When the user starts a new project or adopts this architecture

1. Run `scripts/setup.sh <project-root>` from this skill. It:
   - installs dev dependencies (dependency-cruiser, eslint-plugin-boundaries, knip, vitest),
   - copies the configs from `assets/configs/` into the project,
   - creates `src/features/_template/` from `assets/template-feature/`,
   - merges the `check` scripts into `package.json`,
   - writes/merges `CLAUDE.md` with the architecture rules.
2. Read `references/architecture.md` for the full layout before moving existing code.
3. Migrate incrementally: one feature slice at a time, run `pnpm check` after each move.

## When adding a new feature

1. Run `scripts/new-feature.sh <project-root> <feature-name>` (kebab-case name).
   It clones `src/features/_template/` and rewrites placeholders.
2. Fill in `schema.ts` FIRST (Zod is the single source of truth), derive types
   via `z.infer`, then write queries/actions/components against the schema.
3. Write the feature `README.md` (10–20 lines: purpose, invariants, entry points).
4. Export the public surface from `index.ts` — and nothing else.
5. Run `pnpm check`. Do not consider the feature done while it is red.

## When writing or moving any code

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

Naming: kebab-case files, fixed suffixes (`actions.ts`, `queries.ts`,
`schema.ts`, `types.ts`, `*.test.ts`). Tests are colocated in the feature.
Details: `references/conventions.md`.

## When `pnpm check` fails

Read `references/enforcement.md`. It maps every rule (dependency-cruiser rule
names, ESLint boundaries errors, knip findings) to the correct fix. Never fix a
boundary violation by weakening the config — fix the import or move the code.
The only legitimate config change is registering a new top-level element type,
which should be rare.

## Hard rules (non-negotiable)

- Never put business logic in `app/`. Pages compose, they don't compute.
- Never import a foreign feature's internals — only its `index.ts`.
  If two features import each other, the slice boundary is wrong: extract a
  third feature or move shared parts to `shared/`.
- Never export internals from `index.ts` "just to make a test pass".
- Validate every Server Action input with the feature's Zod schema at the boundary.
- After ANY change: `pnpm check` must be green before reporting done.

## Bundled resources

- `references/architecture.md` — full directory spec + rationale (read when scaffolding/migrating)
- `references/conventions.md` — naming, schema-first pattern, server action recipes
- `references/enforcement.md` — every enforced rule, its error message, and the fix
- `assets/configs/` — drop-in `.dependency-cruiser.cjs`, `eslint.config.mjs`, `knip.json`, `tsconfig` strictness, `vitest.config.ts`
- `assets/template-feature/` — clonable `_template` feature slice
- `assets/CLAUDE.md.template` — architecture rules for the target project's CLAUDE.md
- `scripts/setup.sh` — one-shot project setup
- `scripts/new-feature.sh` — scaffold a feature from the template
- `scripts/check-architecture.sh` — standalone check runner (same as `pnpm check`)
