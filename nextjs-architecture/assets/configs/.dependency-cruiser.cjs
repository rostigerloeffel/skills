/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: 'no-circular',
      severity: 'error',
      comment: 'Circular dependencies make slices unreadable for humans and agents. Break the cycle.',
      from: {},
      to: { circular: true },
    },
    {
      name: 'app-only-routing',
      severity: 'error',
      comment: 'app/ is a thin routing layer: it may only import features/, shared/ and app/ siblings.',
      from: { path: '^src/app' },
      to: {
        path: '^src',
        pathNot: ['^src/(app|features|shared)', '^src/middleware\\.ts$'],
      },
    },
    {
      name: 'features-no-app',
      severity: 'error',
      comment: 'Features must not know about routing. Pass hrefs as props or use shared/config/routes.',
      from: { path: '^src/features' },
      to: { path: '^src/app' },
    },
    {
      name: 'feature-cross-talk-via-index',
      severity: 'error',
      comment: 'Foreign features may only be imported via their public API (index.ts).',
      from: { path: '^src/features/([^/]+)/' },
      to: {
        path: '^src/features/([^/]+)/.+',
        pathNot: '^src/features/$1/.+|^src/features/[^/]+/index\\.ts$',
      },
    },
    {
      name: 'shared-stays-shared',
      severity: 'error',
      comment: 'shared/ must have zero domain knowledge. If it imports a feature, it IS feature code.',
      from: { path: '^src/shared' },
      to: { path: '^src/(features|app)' },
    },
    {
      name: 'no-template-import',
      severity: 'error',
      comment: '_template is a scaffold, never a dependency. Use scripts/new-feature.sh.',
      from: { pathNot: '^src/features/_template' },
      to: { path: '^src/features/_template' },
    },
    {
      name: 'no-orphans',
      severity: 'warn',
      comment: 'Dead files mislead agents. Delete or wire up.',
      from: {
        orphan: true,
        pathNot: [
          '(^|/)\\.[^/]+\\.(js|cjs|mjs|ts|json)$', // dotfiles
          '\\.d\\.ts$',
          '(^|/)(vitest|next|tailwind|postcss)\\.config\\.',
          '^src/features/_template',
          '^src/app', // Next.js routes/layouts are framework entry points
          '^src/middleware\\.ts$',
        ],
      },
      to: {},
    },
    {
      name: 'not-to-dev-dep',
      severity: 'error',
      comment: 'Production code must not depend on devDependencies.',
      from: { path: '^src', pathNot: '\\.(test|spec)\\.(ts|tsx)$' },
      to: {
        dependencyTypes: ['npm-dev'],
        dependencyTypesNot: ['type-only'],
        pathNot: ['node_modules/@types/'],
      },
    },
  ],
  options: {
    doNotFollow: { path: ['node_modules', '\\.next'] },
    exclude: { path: ['\\.next', 'node_modules'] },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: 'tsconfig.json' },
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['import', 'require', 'node', 'default', 'types'],
      mainFields: ['module', 'main', 'types', 'typings'],
    },
    reporterOptions: {
      text: { highlightFocused: true },
    },
  },
};
