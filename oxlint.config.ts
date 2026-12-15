import { defineConfig } from 'oxlint';
import { readdirSync, readFileSync } from 'node:fs';

const integrationTypes = readdirSync(
  new URL('./packages/integrations/src/integrations/', import.meta.url),
  { withFileTypes: true },
)
  .filter((entry) => entry.isDirectory())
  .flatMap((entry) => {
    try {
      const type = JSON.parse(
        readFileSync(
          new URL(
            `./packages/integrations/src/integrations/${entry.name}/integration.json`,
            import.meta.url,
          ),
          'utf8',
        ),
      ).type;
      if (typeof type !== 'string' || !/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(type))
        throw new Error(`Invalid integration type in ${entry.name}`);
      return [type];
    } catch (error) {
      if (error.code === 'ENOENT') return [];
      throw error;
    }
  });
const integrationImports = [
  {
    regex: `^@homora/integrations/(?:definitions/)?(?:${integrationTypes.join('|')})(?:/|$)`,
    message: 'Use the generic integration SDK entry points.',
  },
  {
    regex: '(^|/)packages/integrations/src/integrations/',
    message: 'Use the generic integration SDK entry points.',
  },
];
// A file name other than `index` or `index.js`, spelled without lookahead.
const notIndex =
  '(?:[^i/][^/]*|i(?:[^n/][^/]*)?|in(?:[^d/][^/]*)?|ind(?:[^e/][^/]*)?|inde(?:[^x/][^/]*)?|index[^./][^/]*|index\\.(?:[^j/][^/]*)?|index\\.j(?:[^s/][^/]*)?|index\\.js[^/]+)';
// Relative paths only, so that a package of the same name (`@homora/integrations`) is not matched.
const relativeCapability = (dir, message) => ({
  regex: `^\\.{1,2}/(?:[^/]+/)*${dir}/(?:[^/]+/.+|${notIndex})$`,
  message,
});
/** Backend modules (apps/backend/src/modules/*); each is imported only through its index.ts. */
export const backendModules = [
  'agents',
  'appearance',
  'auth',
  'capacity',
  'devices',
  'discovery',
  'icons',
  'integrations',
  'inventory',
  'knowledge',
  'monitoring',
  'notifications',
  'onboarding',
  'pages',
  'releases',
  'services',
  'weather',
];
const moduleImports = [
  ...backendModules.map((dir) =>
    relativeCapability(dir, `Import the ${dir} module through ${dir}/index.ts.`),
  ),
  relativeCapability('network', 'Import the network policy through core/network/index.ts.'),
];
// Tests may import a source file of another module to mock or spy on it.
const testModuleImports = ['monitoring', 'discovery'].map((dir) =>
  relativeCapability(dir, `Import the ${dir} module through ${dir}/index.ts.`),
);
const restrict = (patterns) => ({ 'eslint/no-restricted-imports': ['error', { patterns }] });

/**
 * Web feature domains from the lowest to the highest (ADR 0051). A domain imports only the ones
 * before it: the Home composes everything, while the card model knows nothing of the Home.
 */
export const webDomains = [
  'topology',
  'monitoring',
  'catalog',
  'integrations',
  'agents',
  'workspace',
  'settings',
  'shell',
];
const domainImports = webDomains.slice(0, -1).map((domain, index) => {
  const higher = webDomains.slice(index + 1);
  return {
    files: [`apps/frontend/src/features/${domain}/**/*.{ts,tsx}`],
    excludeFiles: ['**/*.test.*', '**/*.spec.*'],
    rules: restrict([
      ...integrationImports,
      { regex: '^(@/|(\\.\\./)+)pages/', message: 'Features cannot depend on pages.' },
      {
        regex: `^(@/features/|(\\.\\./)+)(${higher.join('|')})(/|$)`,
        message: `The ${domain} domain cannot import ${higher.join(', ')}: move the shared piece down.`,
      },
    ]),
  };
});
const src = '{ts,tsx,js,jsx,mjs,cjs}';

export default defineConfig({
  plugins: ['typescript', 'react', 'import', 'unicorn', 'oxc', 'promise', 'node', 'vitest'],
  categories: { correctness: 'error', suspicious: 'error', perf: 'error', pedantic: 'error' },
  ignorePatterns: [
    '**/dist/**',
    '**/dist-playground/**',
    'docs/.vitepress/cache/**',
    '.agent/**',
    '.agents/**',
    '.claude/**',
    '.codex/**',
    '.hermes/**',
    '.github/agents/**',
    '.github/skills/**',
    '.impeccable/**',
    '.turbo/**',
    '.idea/**',
    'packages/db/migrations/**',
    'coverage/**',
    'data/**',
  ],
  env: { node: true, es2022: true },
  rules: {
    // Counts runtime dependencies only: a type import adds no coupling at run time. Composition
    // roots, tests, test support, benchmarks and generated files are exempt below.
    'import/max-dependencies': ['error', { max: 10, ignoreTypeImports: true }],
    // A new await in a loop says why it must run in turn, in a disable comment.
    'eslint/no-await-in-loop': 'error',
    // The JSX runtime is automatic, so React does not need to be in scope.
    'react/react-in-jsx-scope': 'off',
    // These stay off. A frozen warning budget would not make them rules, and several of the
    // suggested fixes change behavior or fight the framework.
    // Size and style counts that will not reach zero.
    'eslint/max-classes-per-file': 'off',
    'eslint/max-lines': 'off',
    'eslint/max-lines-per-function': 'off',
    // `async` here implements a signature or a Fastify handler. Fastify uses the returned promise.
    'eslint/require-await': 'off',
    'oxc/no-async-endpoint-handlers': 'off',
    // `u` on every expression, and `Number()` in place of parseInt/parseFloat, reject strings the
    // current calls accept. In-place sort and replace, and querySelector, are rewritten by --fix
    // into a different operation or a lost element type.
    'eslint/require-unicode-regexp': 'off',
    'unicorn/no-array-sort': 'off',
    'unicorn/prefer-number-coercion': 'off',
    'unicorn/prefer-query-selector': 'off',
    'unicorn/prefer-string-replace-all': 'off',
    // Tests assert through branches. The rule would forbid that shape.
    'vitest/no-conditional-in-test': 'off',
    // Vitest passes the second argument to chai as the failure message. One argument is still
    // required, and a third is still rejected.
    'vitest/valid-expect': ['error', { maxArgs: 2, minArgs: 1 }],
    // The adapter harness and the agent package assert through helpers other than `expect`.
    'vitest/expect-expect': [
      'error',
      {
        assertFunctionNames: [
          'expect',
          'expectGeneric',
          'assert.deepEqual',
          'assert.equal',
          'assert.rejects',
          'assert.throws',
        ],
      },
    ],
    // Rules the previous ESLint setup (recommended + typescript-eslint recommended) enforced.
    'typescript/no-explicit-any': 'error',
    'typescript/no-require-imports': 'error',
    'typescript/no-empty-object-type': 'error',
    'eslint/no-empty': 'error',
    'eslint/no-regex-spaces': 'error',
    'eslint/no-useless-assignment': 'error',
    'eslint/no-var': 'error',
    'eslint/prefer-const': 'error',
    'eslint/prefer-rest-params': 'error',
    'eslint/prefer-spread': 'error',
    'react/only-export-components': ['error', { allowConstantExport: true }],
  },
  overrides: [
    {
      // These files exist to wire many modules together: tests drive several layers at once,
      // and the roots and registries list every piece they compose. Splitting them only moves
      // the imports to a file that does the same job.
      files: [
        '**/*.test.{ts,tsx}',
        '**/test-support/**',
        'apps/backend/bench/**',
        'apps/backend/src/app.ts',
        'apps/backend/src/server.ts',
        'apps/backend/src/modules/agents/mcp/index.ts',
        'apps/backend/src/modules/agents/proposals/index.ts',
        'apps/frontend/src/App.tsx',
        'apps/frontend/src/app-routes.tsx',
        'apps/playground/src/main.tsx',
        'packages/widgets/src/registry.ts',
        'packages/widgets/src/translations.en.ts',
        'packages/widgets/src/translations.pt-br.ts',
        'packages/widgets/src/ui/registry.tsx',
        'packages/integrations/src/generated/**',
      ],
      rules: { 'import/max-dependencies': 'off' },
    },
    {
      // Tests, benchmarks and build scripts step through their work in order on purpose.
      files: ['**/*.test.{ts,tsx,mjs}', '**/test-support/**', '**/bench/**', '**/scripts/**'],
      rules: { 'eslint/no-await-in-loop': 'off' },
    },
    {
      // `App` loads its screens on demand; its tests load them up front, for the side effect alone.
      files: ['apps/frontend/src/App*.test.tsx', 'apps/frontend/src/test-app-chunks.ts'],
      rules: { 'import/no-unassigned-import': 'off' },
    },
    {
      // Playwright fixtures are functions that take a `use` callback and an object pattern, which
      // these rules read as a React hook and an empty destructuring.
      files: ['e2e/**/*.ts'],
      rules: { 'react-hooks/rules-of-hooks': 'off', 'no-empty-pattern': 'off' },
    },
    {
      files: [`packages/integrations/{src,test-support}/**/*.${src}`],
      rules: restrict([
        {
          regex: '^@homora/(backend|frontend|db)(/|$)',
          message: 'Integration runtime must not depend on application packages.',
        },
        {
          regex: '(^|/)apps/(backend|frontend)(/|$)',
          message: 'Integration runtime must not depend on application source.',
        },
      ]),
    },
    {
      files: [`packages/shared/src/**/*.${src}`],
      rules: restrict([{ regex: '^@homora/integrations(/|$)', message: 'No integrations.' }]),
    },
    {
      files: [`packages/ui/src/**/*.${src}`],
      rules: restrict([
        {
          regex: '^@homora/(backend|frontend|db|shared|integrations|widgets)(/|$)',
          message: 'UI must not depend on application or domain packages.',
        },
        {
          regex: '(^|/)(apps/(backend|frontend)|packages/(db|shared|integrations|widgets))(/|$)',
          message: 'UI must not depend on application or domain source.',
        },
        { regex: '^@/', message: 'UI must not import app aliases.' },
      ]),
    },
    {
      files: [`packages/widgets/{src,test-support}/**/*.${src}`],
      rules: restrict([
        {
          regex: '^@homora/(backend|frontend|db|shared|integrations)(/|$)',
          message: 'Widgets must not depend on applications or integrations.',
        },
        {
          regex: '(^|/)apps/(backend|frontend)(/|$)',
          message: 'Widgets must not depend on application source.',
        },
        {
          regex: '^\\.{1,2}/(?:.*/)?integrations(/|$)',
          message: 'Widgets must not depend on integration source.',
        },
      ]),
    },
    {
      files: [`packages/widgets/src/widgets/**/*.${src}`],
      excludeFiles: ['packages/widgets/src/widgets/**/ui/**'],
      rules: restrict([
        {
          regex: '^react(?:/|$)|^react-dom(?:/|$)|^@homora/ui(?:/|$)',
          message: 'Compiled widget modules cannot import UI.',
        },
        {
          regex:
            '^@homora/(backend|frontend|db|shared|integrations)(/|$)|(^|/)apps/|(^|/)integrations/',
          message: 'Widgets cannot depend on applications or integrations.',
        },
      ]),
    },
    {
      files: ['apps/frontend/src/**/*.{ts,tsx}', 'apps/playground/src/**/*.{ts,tsx}'],
      excludeFiles: ['**/*.test.*', '**/*.spec.*'],
      rules: restrict(integrationImports),
    },
    {
      files: ['apps/frontend/src/{components,hooks,lib}/**/*.{ts,tsx}'],
      excludeFiles: ['**/*.test.*', '**/*.spec.*'],
      rules: restrict([
        ...integrationImports,
        {
          regex: '^(@/|(\\.\\./)+)(features|pages)/',
          message:
            'Shared frontend code cannot depend on features or pages; move it into the feature.',
        },
      ]),
    },
    {
      files: ['apps/frontend/src/features/**/*.{ts,tsx}'],
      excludeFiles: ['**/*.test.*', '**/*.spec.*'],
      rules: restrict([
        ...integrationImports,
        { regex: '^(@/|(\\.\\./)+)pages/', message: 'Features cannot depend on pages.' },
      ]),
    },
    ...domainImports,
    {
      files: ['apps/backend/src/**/*.ts', 'apps/backend/bench/**/*.ts'],
      excludeFiles: ['**/*.test.*', '**/*.spec.*'],
      rules: restrict([...integrationImports, ...moduleImports]),
    },
    {
      // Core is what every module builds on, so it cannot depend on a module.
      files: ['apps/backend/src/core/**/*.ts'],
      excludeFiles: ['**/*.test.*', '**/*.spec.*'],
      rules: restrict([
        ...integrationImports,
        ...moduleImports,
        { regex: '^(\\.\\./)+modules/', message: 'Core cannot import a backend module.' },
      ]),
    },
    {
      files: [
        'apps/backend/src/**/*.test.ts',
        'apps/backend/src/**/*.spec.ts',
        'apps/backend/bench/**/*.test.ts',
        'apps/backend/bench/**/*.spec.ts',
      ],
      rules: restrict(testModuleImports),
    },
    {
      files: ['apps/frontend/src/main.tsx', 'apps/playground/src/main.tsx'],
      rules: { 'react/only-export-components': 'off' },
    },
    {
      // Exporting more than components only costs Fast Refresh in development, and here the other
      // export is the point: a widget entry registers itself, a provider ships with its hook,
      // Expo Router reads `unstable_settings` from the layout and Android widgets are not React.
      files: [
        'packages/widgets/src/widgets/*/ui/index.tsx',
        'packages/widgets/src/ui/host.tsx',
        'packages/widgets/src/ui/summary.tsx',
        'clients/mobile/src/app/_layout.tsx',
        'clients/mobile/src/data/ServerProvider.tsx',
        'clients/mobile/src/ui/theme.tsx',
        'clients/mobile/src/features/widgets/widgets.tsx',
      ],
      rules: { 'react/only-export-components': 'off' },
    },
    {
      // Code generated by shadcn/ui and kept as-is: upstream uses these patterns.
      files: [
        'packages/ui/src/components/**/*.{ts,tsx}',
        'apps/frontend/src/components/sidebar.tsx',
        'apps/frontend/src/hooks/use-mobile.ts',
      ],
      rules: {
        'react/only-export-components': 'off',
        'react/purity': 'off',
        // Upstream names a variant prop `size`, which explicit-length-check reads as a collection,
        // and the context value is the object shadcn passes through.
        'react/jsx-no-constructed-context-values': 'off',
        'unicorn/explicit-length-check': 'off',
      },
    },
  ],
});
