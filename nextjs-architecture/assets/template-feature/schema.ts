import { z } from 'zod';

// Single source of truth fuer die Datenform dieses Features.
// Types werden in types.ts via z.infer abgeleitet — nie duplizieren.

export const __FEATURE_CAMEL__Schema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1),
  createdAt: z.coerce.date(),
});

// Input-Schema fuer die Create-Action (ohne server-generierte Felder).
export const create__FEATURE_PASCAL__Schema = __FEATURE_CAMEL__Schema.omit({
  id: true,
  createdAt: true,
});
