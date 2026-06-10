# Conventions Reference

Concrete coding conventions. Follow these exactly — their value is uniformity,
not individual brilliance.

## Naming

- Files & folders: **kebab-case** (`invoice-form.tsx`, `use-invoice-totals.ts`).
- Fixed suffixes per role: `actions.ts`, `queries.ts`, `schema.ts`, `types.ts`,
  `*.test.ts`. One role per file.
- React components: PascalCase export, kebab-case filename.
- Hooks: `use-*.ts` in `hooks/`, exported as `useXyz`.
- Feature names: singular domain nouns (`invoice`, `auth`, `billing`), kebab-case.
- Keep files under ~200 lines. Split by responsibility, not by line count alone.

## Schema-first (Zod as single source of truth)

Define data shape once, derive everything:

```ts
// features/invoice/schema.ts
import { z } from 'zod';

export const lineItemSchema = z.object({
  description: z.string().min(1),
  quantity: z.number().int().positive(),
  unitPriceCents: z.number().int().nonnegative(),
});

export const invoiceSchema = z.object({
  customerId: z.uuid(),
  items: z.array(lineItemSchema).min(1),
  dueDate: z.coerce.date(),
});

export const createInvoiceSchema = invoiceSchema; // input schema may diverge later
```

```ts
// features/invoice/types.ts
import type { z } from 'zod';
import type { invoiceSchema, lineItemSchema } from './schema';

export type Invoice = z.infer<typeof invoiceSchema>;
export type LineItem = z.infer<typeof lineItemSchema>;
```

Never hand-write an interface that duplicates a schema. Never validate with
ad-hoc `if` checks where a schema exists.

## Server Action recipe

```ts
// features/invoice/server/actions.ts
'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { createInvoiceSchema } from '../schema';
import { requireUser } from '@/shared/lib/auth';
import { db } from '@/shared/lib/db';

export async function createInvoice(input: unknown) {
  const user = await requireUser();                  // 1. auth at the boundary
  const parsed = createInvoiceSchema.safeParse(input); // 2. validate at the boundary
  if (!parsed.success) {
    return { ok: false as const, errors: z.flattenError(parsed.error).fieldErrors };
  }
  const invoice = await db.invoice.create({ /* … */ }); // 3. mutate
  revalidatePath('/dashboard/invoices');                 // 4. revalidate
  return { ok: true as const, id: invoice.id };
}
```

Rules: input is `unknown`, never trust the caller's types. Return discriminated
unions (`ok: true | false`), don't throw for expected validation failures.

## Query recipe

```ts
// features/invoice/server/queries.ts
import 'server-only';                  // hard guarantee: never in client bundle
import { cache } from 'react';
import { db } from '@/shared/lib/db';

export const getInvoiceById = cache(async (id: string) => {
  return db.invoice.findUnique({ where: { id }, include: { items: true } });
});
```

## Page recipe (thin route)

```tsx
// app/dashboard/invoices/[id]/page.tsx
import { notFound } from 'next/navigation';
import { getInvoiceById, InvoiceDetail } from '@/features/invoice';

export default async function InvoicePage(
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const invoice = await getInvoiceById(id);
  if (!invoice) notFound();
  return <InvoiceDetail invoice={invoice} />;
}
```

If a page grows beyond ~20 lines, extract a `<FeatureName>Screen` component
into the feature.

## Public API (`index.ts`)

```ts
// features/invoice/index.ts
export { InvoiceList } from './components/invoice-list';
export { InvoiceForm } from './components/invoice-form';
export { createInvoice } from './server/actions';
export { getInvoiceById, listInvoices } from './server/queries';
export type { Invoice, LineItem } from './types';
```

Export the minimum. Internals (hooks, sub-components, helpers) stay private.

## Feature README template

```markdown
# invoice

Manages customer invoices: creation, listing, status transitions.

## Invariants
- An invoice always has ≥ 1 line item (enforced in schema).
- Status transitions only via `transitionInvoice` action, never direct updates.

## Entry points
- UI: `InvoiceList`, `InvoiceForm`
- Server: `createInvoice`, `getInvoiceById`

## Depends on
- shared/lib/db, shared/lib/auth
```

## Tests

- Colocated: `features/<name>/<name>.test.ts` (unit/integration of schema,
  actions, queries) plus `*.test.tsx` next to complex components.
- Test the schema's edge cases explicitly — it's the contract.
- Vitest; mock at the `shared/lib` seam, not deep inside the feature.

## Imports

- Use the `@/` alias for cross-folder imports (`@/features/invoice`,
  `@/shared/ui/button`). Relative imports only within the same feature.
- Never `../../../` across layer boundaries — it hides violations from humans
  (the tools catch them anyway).
