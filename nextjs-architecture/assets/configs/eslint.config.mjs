// eslint.config.mjs — Flat config (ESLint 9) with architecture boundaries.
// Mirrors .dependency-cruiser.cjs: ESLint = instant in-editor feedback,
// dependency-cruiser = graph-level rules (cycles, orphans).
import { FlatCompat } from '@eslint/eslintrc';
import boundaries from 'eslint-plugin-boundaries';

const compat = new FlatCompat({ baseDirectory: import.meta.dirname });

export default [
  ...compat.extends('next/core-web-vitals', 'next/typescript'),

  {
    files: ['src/**/*.{ts,tsx}'],
    plugins: { boundaries },
    settings: {
      'boundaries/include': ['src/**/*'],
      'boundaries/elements': [
        { type: 'app', pattern: 'src/app/**/*' },
        { type: 'middleware', pattern: 'src/middleware.ts', mode: 'full' },
        {
          type: 'feature',
          pattern: 'src/features/*/**/*',
          capture: ['featureName'],
        },
        { type: 'shared', pattern: 'src/shared/**/*' },
      ],
    },
    rules: {
      // Every file must belong to a registered element type.
      'boundaries/no-unknown-files': 'error',
      'boundaries/no-unknown': 'error',

      // Disallow-by-default import matrix.
      'boundaries/element-types': [
        'error',
        {
          default: 'disallow',
          message:
            '${file.type} darf nicht aus ${dependency.type} importieren. ' +
            'Siehe references/enforcement.md im nextjs-architecture Skill.',
          rules: [
            { from: 'app', allow: ['app', 'feature', 'shared'] },
            { from: 'middleware', allow: ['shared'] },
            {
              from: 'feature',
              allow: [
                'shared',
                // own internals
                ['feature', { featureName: '${from.featureName}' }],
                // foreign features: allowed here, narrowed to index.ts by entry-point rule below
                'feature',
              ],
            },
            { from: 'shared', allow: ['shared'] },
          ],
        },
      ],

      // Foreign features only via their public API.
      'boundaries/entry-point': [
        'error',
        {
          default: 'disallow',
          message:
            'Fremde Features nur über deren index.ts importieren (@/features/<name>).',
          rules: [
            {
              target: [['feature', { featureName: '${from.featureName}' }]],
              allow: '**', // own feature: everything
            },
            {
              target: ['feature'],
              allow: 'index.ts', // foreign feature: public API only
            },
            { target: ['app', 'shared', 'middleware'], allow: '**' },
          ],
        },
      ],

      // Hygiene that keeps agent diffs honest.
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['*/features/_template', '*/features/_template/*'],
              message: '_template ist ein Scaffold. scripts/new-feature.sh nutzen.',
            },
          ],
        },
      ],
      '@typescript-eslint/consistent-type-imports': [
        'error',
        { prefer: 'type-imports', fixStyle: 'inline-type-imports' },
      ],
    },
  },
];
