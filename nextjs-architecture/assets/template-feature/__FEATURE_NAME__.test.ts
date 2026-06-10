import { describe, expect, it } from 'vitest';
import { create__FEATURE_PASCAL__Schema } from './schema';

describe('__FEATURE_CAMEL__Schema', () => {
  it('accepts a valid input', () => {
    const result = create__FEATURE_PASCAL__Schema.safeParse({ name: 'Beispiel' });
    expect(result.success).toBe(true);
  });

  it('rejects an empty name', () => {
    const result = create__FEATURE_PASCAL__Schema.safeParse({ name: '' });
    expect(result.success).toBe(false);
  });
});
