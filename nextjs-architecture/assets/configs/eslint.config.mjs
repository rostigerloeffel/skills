// eslint.config.mjs — Next.js base + architecture boundaries + quality budgets.
// If the project already has an eslint.config.mjs, do NOT replace it: import
// and spread ./eslint.architecture.mjs into the existing config instead.
import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';
import architecture from './eslint.architecture.mjs';

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  ...architecture,
  globalIgnores([
    '.next/**',
    'out/**',
    'build/**',
    'coverage/**',
    'reports/**',
    'playwright-report/**',
    'test-results/**',
    'next-env.d.ts',
    'features/_template/**',
  ]),
]);
