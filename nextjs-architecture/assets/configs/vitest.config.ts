import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';

const rootDir = fileURLToPath(new URL('.', import.meta.url));

export default defineConfig({
  resolve: {
    alias: { '@': rootDir },
  },
  test: {
    include: ['{app,features,shared}/**/*.test.{ts,tsx}'],
    exclude: ['features/_template/**'],
    environment: 'node',
    // Components needing DOM: add `// @vitest-environment jsdom` at the top of
    // the test file (requires `jsdom` as devDependency).
  },
});
