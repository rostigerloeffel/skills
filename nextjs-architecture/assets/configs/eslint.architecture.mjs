// eslint.architecture.mjs — architecture boundaries + quality budgets.
// Imported by the skill's eslint.config.mjs. If your project already has its
// own ESLint flat config, spread this array into it instead:
//
//   import architecture from './eslint.architecture.mjs';
//   export default defineConfig([...nextConfigs, ...architecture, ...]);
//
// Note: `@typescript-eslint/*` rules below assume the consuming config also
// includes `eslint-config-next/typescript` (registers the plugin).
import boundaries from 'eslint-plugin-boundaries';
import security from 'eslint-plugin-security';
import noUnsanitized from 'eslint-plugin-no-unsanitized';
import sonarjs from 'eslint-plugin-sonarjs';
import unicorn from 'eslint-plugin-unicorn';

const SRC_FILES = [
  'app/**/*.{ts,tsx}',
  'features/**/*.{ts,tsx}',
  'shared/**/*.{ts,tsx}',
  'proxy.ts',
  'middleware.ts',
];

// include must cover ALL files in the layers (also .css etc.), otherwise
// non-TS imports like app/globals.css would be flagged as unknown elements.
const SRC_INCLUDE = [
  'app/**/*',
  'features/**/*',
  'shared/**/*',
  'proxy.ts',
  'middleware.ts',
];

const architectureConfig = [
  security.configs.recommended,
  noUnsanitized.configs.recommended,

  // --- Layer boundaries -------------------------------------------------
  // Mirrors .dependency-cruiser.cjs: ESLint = instant in-editor feedback,
  // dependency-cruiser = graph-level rules (cycles, orphans).
  {
    files: SRC_FILES,
    plugins: { boundaries },
    settings: {
      'boundaries/include': SRC_INCLUDE,
      'boundaries/elements': [
        // mode 'folder' (default): the pattern matches the element's FOLDER;
        // every file inside belongs to it. Do not use file globs ('app/**')
        // here — they break the element root and the entry-point rule.
        { type: 'app', pattern: 'app', mode: 'folder' },
        { type: 'proxy', pattern: ['proxy.ts', 'middleware.ts'], mode: 'full' },
        {
          type: 'feature',
          pattern: 'features/*',
          mode: 'folder',
          capture: ['featureName'],
        },
        { type: 'shared', pattern: 'shared', mode: 'folder' },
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
            { from: 'proxy', allow: ['shared'] },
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
            { target: ['app', 'shared', 'proxy'], allow: '**' },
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

  // --- Quality budgets ----------------------------------------------------
  // Measured by `npm run analyze` (ESLint errors/warnings feed the ratchet).
  {
    files: ['**/*.{ts,tsx,js,jsx,mjs}'],
    plugins: { sonarjs, unicorn },
    rules: {
      'unicorn/filename-case': ['error', { case: 'kebabCase' }],
      'security/detect-object-injection': 'off',
      complexity: ['error', { max: 10 }],
      'max-depth': ['error', 3],
      'max-lines-per-function': ['error', { max: 200, skipBlankLines: true, skipComments: true }],
      'max-lines': ['error', { max: 400, skipBlankLines: true, skipComments: true }],
      'max-params': ['error', 4],
      'max-nested-callbacks': ['error', 3],
      'sonarjs/cognitive-complexity': ['error', 15],
      'sonarjs/no-duplicate-string': ['warn', { threshold: 5 }],
      'sonarjs/no-identical-functions': 'error',
      'sonarjs/no-collapsible-if': 'error',
      'sonarjs/no-redundant-boolean': 'error',
      'sonarjs/prefer-single-boolean-return': 'error',
    },
  },

  // --- Relaxations for tests and operational scripts -----------------------
  {
    files: ['**/*.test.{ts,tsx}', 'e2e/**/*.{ts,tsx}', 'scripts/**/*.{ts,mjs}'],
    rules: {
      'max-lines-per-function': 'off',
      'max-lines': 'off',
      'sonarjs/no-duplicate-string': 'off',
      'sonarjs/cognitive-complexity': 'off',
    },
  },
  {
    // Local operational tooling reads known local files by computed paths and
    // polls with deeper nesting than product code allows.
    files: ['scripts/**/*.{ts,mjs}'],
    rules: {
      'max-depth': 'off',
      'security/detect-non-literal-fs-filename': 'off',
    },
  },
];

export default architectureConfig;
