import type { z } from 'zod';
import type { __FEATURE_CAMEL__Schema, create__FEATURE_PASCAL__Schema } from './schema';

export type __FEATURE_PASCAL__ = z.infer<typeof __FEATURE_CAMEL__Schema>;
export type Create__FEATURE_PASCAL__Input = z.infer<typeof create__FEATURE_PASCAL__Schema>;
