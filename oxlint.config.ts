import { defineConfig } from 'oxlint';
import { readdirSync, readFileSync } from 'node:fs';
import { ratchet } from './oxlint.ratchet.ts';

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
// The regex engine has no lookahead, so the "everything except index" rule uses a negated group.
const capability = (dir, message) => ({
  group: [`**/${dir}/**`, `!**/${dir}/index`, `!**/${dir}/index.js`],
  message,
  caseSensitive: true,
});
const backendCapabilityImports = [
  capability('monitoring', 'Import the monitoring capability through monitoring/index.ts.'),
  capability('transfer', 'Import configuration transfer through transfer/index.ts.'),
  capability('discovery', 'Import Docker discovery through discovery/index.ts.'),
];
// Tests of these may import a source file to mock or spy on it.
const productionCapabilityImports = [
  ...backendCapabilityImports,
  ...['network', 'auth', 'appearance', 'services', 'pages', 'widget-monitoring'].map((dir) =>
    capability(dir, `Import ${dir} through ${dir}/index.ts.`),
  ),
];
// Inside a capability folder, files import each other directly.
const capabilityFolders = [
  'apps/backend/src/{monitoring,transfer,discovery,network,auth,appearance,services,pages,widget-monitoring}/**/*.ts',
];
const restrict = (patterns) => ({ 'eslint/no-restricted-imports': ['error', { patterns }] });
const src = '{ts,tsx,js,jsx,mjs,cjs}';

export default defineConfig({
  plugins: ['typescript', 'react', 'import', 'unicorn', 'oxc', 'promise', 'node', 'vitest'],
  categories: { correctness: 'error', suspicious: 'error', perf: 'error', pedantic: 'error' },
  ignorePatterns: [
    '**/dist/**',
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
    ...ratchet,
    // The JSX runtime is automatic, so React does not need to be in scope.
    'react/react-in-jsx-scope': 'off',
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
    'react/only-export-components': ['warn', { allowConstantExport: true }],
  },
  overrides: [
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
      files: ['apps/frontend/src/**/*.{ts,tsx}'],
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
    {
      files: ['apps/frontend/src/features/services/**/*.{ts,tsx}'],
      excludeFiles: ['**/*.test.*', '**/*.spec.*'],
      rules: restrict([
        {
          regex: '^(@/features/|(\\.\\./)+)(dashboard|connections)/',
          message:
            'The card model cannot import the Home grid or connection screens. Move the shared piece down.',
        },
      ]),
    },
    {
      files: ['apps/frontend/src/features/hosts/**/*.{ts,tsx}'],
      excludeFiles: ['**/*.test.*', '**/*.spec.*'],
      rules: restrict([
        {
          regex: '^(@/features/|(\\.\\./)+)(dashboard|uptime)/',
          message: 'Hosts cannot import the Home grid or uptime charts. Compose those from Home.',
        },
      ]),
    },
    {
      files: ['apps/frontend/src/features/uptime/**/*.{ts,tsx}'],
      excludeFiles: ['**/*.test.*', '**/*.spec.*'],
      rules: restrict([
        {
          regex: '^(@/features/|(\\.\\./)+)dashboard/',
          message: 'Uptime cannot import the Home grid.',
        },
      ]),
    },
    {
      files: ['apps/backend/src/**/*.ts', 'apps/backend/bench/**/*.ts'],
      excludeFiles: capabilityFolders,
      rules: restrict([...integrationImports, ...productionCapabilityImports]),
    },
    {
      files: [
        'apps/backend/src/**/*.test.ts',
        'apps/backend/src/**/*.spec.ts',
        'apps/backend/bench/**/*.test.ts',
        'apps/backend/bench/**/*.spec.ts',
      ],
      excludeFiles: capabilityFolders,
      rules: restrict(backendCapabilityImports),
    },
    {
      files: capabilityFolders,
      excludeFiles: ['**/*.test.*', '**/*.spec.*'],
      rules: restrict(integrationImports),
    },
    { files: ['apps/frontend/src/main.tsx'], rules: { 'react/only-export-components': 'off' } },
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
        'react/set-state-in-effect': 'off',
      },
    },
  ],
});
