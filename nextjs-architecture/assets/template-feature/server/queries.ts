import 'server-only';

import { cache } from 'react';
import type { __FEATURE_PASCAL__ } from '../types';

export const get__FEATURE_PASCAL__ById = cache(
  async (id: string): Promise<__FEATURE_PASCAL__ | null> => {
    // return db.__FEATURE_CAMEL__.findUnique({ where: { id } });
    void id;
    return null;
  },
);

export const list__FEATURE_PASCAL__s = cache(
  async (): Promise<__FEATURE_PASCAL__[]> => {
    // return db.__FEATURE_CAMEL__.findMany();
    return [];
  },
);
