'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { create__FEATURE_PASCAL__Schema } from '../schema';

export async function create__FEATURE_PASCAL__(input: unknown) {
  // 1. Auth an der Boundary (aktivieren, sobald shared/lib/auth existiert):
  // const user = await requireUser();

  // 2. Validierung an der Boundary — Input ist IMMER unknown.
  const parsed = create__FEATURE_PASCAL__Schema.safeParse(input);
  if (!parsed.success) {
    return { ok: false as const, errors: z.flattenError(parsed.error).fieldErrors };
  }

  // 3. Mutation (DB-Aufruf hier).
  // const created = await db.__FEATURE_CAMEL__.create({ data: parsed.data });

  // 4. Cache invalidieren.
  revalidatePath('/__FEATURE_NAME__');

  return { ok: true as const };
}
