import { defineConfig } from 'vitest/config';
import path from 'node:path';

export default defineConfig({
  resolve: {
    alias: { '@': path.resolve(__dirname, './src') },
  },
  test: {
    include: ['src/**/*.test.{ts,tsx}'],
    exclude: ['src/features/_template/**'],
    environment: 'node',
    // Components needing DOM: add `// @vitest-environment jsdom` at the top of the test file.
  },
});
