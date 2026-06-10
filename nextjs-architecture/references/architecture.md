# Architecture Reference

Full specification of the feature-driven Next.js architecture. Read this when
scaffolding a project, migrating an existing codebase, or deciding whether a
new top-level element type is justified.

## Why this shape (for humans AND AI agents)

1. **Path = purpose.** `features/invoice/server/actions.ts` tells you everything
   without opening the file. An AI can *predict* paths instead of searching.
2. **Bounded context windows.** Working on `invoice` requires reading only
   `features/invoice/` (+ `shared/` types it uses). Small, complete contexts
   reduce hallucination and speed up agentic loops.
3. **Cheap verification.** Strict TS + dependency rules + tests mean an agent's
   mistakes turn red immediately (`pnpm check`), enabling self-correction.

## Directory layout

```
src/
├── app/                          # Next.js App Router — ROUTING ONLY
│   ├── (marketing)/              # route groups as needed
│   ├── dashboard/
│   │   ├── layout.tsx
│   │   └── invoices/
│   │       ├── page.tsx          # ≤ ~20 lines: parse params, render feature component
│   │       └── [id]/page.tsx
│   ├── api/                      # only for EXTERNAL consumers (webhooks, mobile).
│   │   └── webhooks/stripe/route.ts   # Internal mutations use Server Actions instead.
│   ├── layout.tsx
│   └── globals.css
│
├── features/
│   ├── _template/                # clonable scaffold — never imported, never shipped
│   └── invoice/                  # example slice
│       ├── index.ts              # PUBLIC API — the only legal import target for outsiders
│       ├── README.md             # purpose, invariants, entry points (10–20 lines)
│       ├── components/
│       │   ├── invoice-list.tsx
│       │   └── invoice-form.tsx
│       ├── server/
│       │   ├── actions.ts        # 'use server' mutations; validate input, revalidate
│       │   └── queries.ts        # data access; wrap with cache()/unstable_cache
│       ├── hooks/
│       │   └── use-invoice-totals.ts
│       ├── schema.ts             # Zod — single source of truth
│       ├── types.ts              # z.infer-derived types + view models
│       └── invoice.test.ts       # colocated tests
│
├── shared/
│   ├── ui/                       # design system: Button, Dialog, Table … NO domain knowledge
│   ├── lib/                      # db client, auth helpers, generic utils, logger
│   └── config/                   # env parsing (Zod!), constants, feature flags
│
└── middleware.ts
```

## Layer contracts

### `app/`
- A `page.tsx` does three things max: parse/validate route params, fetch via a
  feature query (or pass through), render a feature component.
- `layout.tsx` composes shells from `shared/ui` and feature components.
- No `db` imports, no business branching, no Zod schemas defined here.
- `app/api/` exists only for external consumers (webhooks, third-party
  callbacks, mobile clients). Internal mutations are Server Actions in the
  owning feature.

### `features/<name>/`
- `index.ts` re-exports ONLY what other layers may use. Keep it minimal;
  every export is a contract you must maintain.
- `server/actions.ts`: every action starts with `schema.parse(input)` (or
  `safeParse` + typed error return), performs the mutation, then
  `revalidatePath`/`revalidateTag`. Auth checks happen here too.
- `server/queries.ts`: all reads. Mark with `import 'server-only'` so client
  bundles can never pull them in.
- Cross-feature use: import from the other feature's `index.ts` only. If this
  becomes frequent or bidirectional, the slice boundary is wrong — extract a
  shared domain concept into a new feature or into `shared/`.
- A feature may NOT import from `app/`. Navigation targets are passed in as
  props (`href`) or constants from `shared/config/routes.ts`.

### `shared/`
- `shared/ui` components are dumb: props in, JSX out. If a component knows the
  word "invoice", it belongs in the feature.
- `shared` never imports from `features` or `app`. If you feel the urge, the
  code you're writing is feature code.

## Migration playbook (existing codebase)

1. Run `scripts/setup.sh` — configs land, but expect many violations.
2. `npx depcruise src --config .dependency-cruiser.cjs` to get the violation map.
3. Pick the smallest coherent domain. Create its slice via `scripts/new-feature.sh`.
4. Move code in this order: schema → queries → actions → components → page rewiring.
5. `pnpm check` green → commit → next slice.
6. Temporary escape hatch: dependency-cruiser supports a `--no-progress`-style
   gradual adoption by scoping `includeOnly` to migrated folders; widen it as
   you go. Do NOT silence rules globally.

## When is a new top-level element type justified?

Almost never. Valid examples: `src/jobs/` (queue workers), `src/cli/`. If added:
register it in `.dependency-cruiser.cjs` AND `eslint.config.mjs` (boundaries
elements) with explicit allowed targets, and document it in the project CLAUDE.md.
