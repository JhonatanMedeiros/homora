import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, relative, sep } from 'node:path';

// Files whose import cycles predate `import/no-cycle`; see scripts/ci/import-cycle-ratchet.mjs.
const cycleBaseline: string[] = JSON.parse(
  readFileSync(new URL('./scripts/ci/import-cycle-baseline.json', import.meta.url), 'utf8'),
);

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
  'network-reads',
  'notifications',
  'onboarding',
  'pages',
  'releases',
  'restore',
  'services',
  'telemetry',
  'traffic',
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

// A module's internal folders are entry points, just like the modules themselves.
const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&');
const childDirs = (dir) =>
  existsSync(dir)
    ? readdirSync(dir, { withFileTypes: true }).filter((entry) => entry.isDirectory())
    : [];
function directories(root) {
  return [root, ...childDirs(root).flatMap((entry) => directories(`${root}/${entry.name}`))];
}
const backendRoot = 'apps/backend/src/modules';
const frontendRoot = 'apps/frontend/src/features';
const frontendSourceDirs = directories('apps/frontend/src');
const backendSourceDirs = [
  ...directories('apps/backend/src'),
  ...directories('apps/backend/bench'),
];
const within = (path, folder) => path === folder || path.startsWith(`${folder}/`);
const moduleFolders = (root) =>
  childDirs(root).flatMap((entry) => directories(`${root}/${entry.name}`).slice(1));
// Fixture folders contain test data rather than production entry points.
const backendFolders = moduleFolders(backendRoot).filter((dir) => !dir.endsWith('/fixtures'));
const frontendFolders = moduleFolders(frontendRoot).filter(
  (dir) => !dir.split('/').includes('messages'),
);
const messageFolders = webDomains.map((domain) => `${frontendRoot}/${domain}/messages`);

// These entries must stay separate to preserve their existing lazy-loaded chunks.
const splitEntries = {
  // Each locale imports its matching toolbox catalog without loading the other language.
  'apps/frontend/src/features/workspace/messages/en.ts': [
    'apps/frontend/src/features/workspace/toolbox/messages/toolbox.en',
  ],
  'apps/frontend/src/features/workspace/messages/pt-BR.ts': [
    'apps/frontend/src/features/workspace/toolbox/messages/toolbox.pt-br',
  ],
  // Keep the icon library dialog lazy.
  'apps/frontend/src/features/catalog/icon-picker.tsx': [
    'apps/frontend/src/features/catalog/icons/icon-library-dialog',
  ],
  // The studio overlay loads its editor lazily while sharing the open-state store.
  'apps/frontend/src/pages/theme-studio-overlay.tsx': [
    'apps/frontend/src/features/settings/studio/theme-studio',
    'apps/frontend/src/features/settings/studio/studio-store',
  ],
  // The command opens the studio without loading its editor.
  'apps/frontend/src/features/shell/palette/command-palette-commands.tsx': [
    'apps/frontend/src/features/settings/studio/studio-command',
  ],
  // Authentication bootstrap loads before the lazily loaded sign-in page.
  'apps/frontend/src/App.tsx': [
    'apps/frontend/src/features/shell/auth/auth-loading',
    'apps/frontend/src/features/shell/auth/use-auth',
  ],
  // Route bootstrap uses auth loading and the lightweight tool registry.
  'apps/frontend/src/app-routes.tsx': [
    'apps/frontend/src/features/shell/auth/auth-loading',
    'apps/frontend/src/features/workspace/toolbox/registry',
  ],
  // The services screen stays separate from the lazy home screen.
  'apps/frontend/src/pages/services-page.tsx': [
    'apps/frontend/src/features/workspace/home/services-screen',
  ],
  // The registry stays available without loading the tools page.
  'apps/frontend/src/pages/tools-page.tsx': [
    'apps/frontend/src/features/workspace/toolbox/registry',
  ],
  // Tool session state is used without loading the tool screens.
  'apps/frontend/src/pages/use-shell-navigation.ts': [
    'apps/frontend/src/features/workspace/toolbox/tool-session',
  ],
  // Palette search uses the lightweight registry without loading tools.
  'apps/frontend/src/features/shell/palette/toolbox-commands.tsx': [
    'apps/frontend/src/features/workspace/toolbox/registry',
  ],
};

// Matches a single path component except the listed complete entry names, without lookaround.
function exceptNames(names) {
  const unique = [...new Set(names)];
  const prefixes = new Set(
    unique.flatMap((name) => Array.from({ length: name.length + 1 }, (_, i) => name.slice(0, i))),
  );
  const alternatives = [];
  for (const prefix of prefixes) {
    const children = [
      ...new Set(
        unique
          .filter((name) => name.startsWith(prefix) && name.length > prefix.length)
          .map((name) => name[prefix.length]),
      ),
    ];
    if (children.length > 0) {
      const chars = children.map((char) => char.replace(/[\\\]\-^]/gu, '\\$&')).join('');
      alternatives.push(`${escapeRegex(prefix)}[^${chars}].*`);
    }
    if (prefix && !unique.includes(prefix)) alternatives.push(escapeRegex(prefix));
  }
  return `(?:${alternatives.join('|')})`;
}
const directPath = (from, target) => {
  const value = relative(from, target).split(sep).join('/');
  return value.startsWith('.') ? value : `./${value}`;
};
function folderPatterns(from, folders, file) {
  const patterns = [];
  for (const folder of folders) {
    if (within(from, folder)) continue;
    const allowed = ['index', 'index.js'];
    for (const entry of splitEntries[file] ?? [])
      if (entry.startsWith(`${folder}/`)) allowed.push(entry.slice(folder.length + 1));
    const remainder = exceptNames(allowed);
    patterns.push({
      regex: `^${escapeRegex(directPath(from, folder))}/${remainder}$`,
      message: `Import through ${folder}/index.ts.`,
    });
    if (folder.startsWith(`${frontendRoot}/`))
      patterns.push({
        regex: `^@/${escapeRegex(folder.slice('apps/frontend/src/'.length))}/${remainder}$`,
        message: `Import through ${folder}/index.ts.`,
      });
  }
  return patterns;
}
function inheritedImports(dir, backend) {
  if (backend)
    return [
      ...integrationImports,
      ...moduleImports,
      ...(within(dir, 'apps/backend/src/core')
        ? [{ regex: '^(\\.\\./)+modules/', message: 'Core cannot import a backend module.' }]
        : []),
    ];
  const feature = webDomains.find((domain) => within(dir, `${frontendRoot}/${domain}`));
  if (feature) {
    const higher = webDomains.slice(webDomains.indexOf(feature) + 1);
    return [
      ...integrationImports,
      { regex: '^(@/|(\\.\\./)+)pages/', message: 'Features cannot depend on pages.' },
      ...(higher.length > 0
        ? [
            {
              regex: `^(@/features/|(\\.\\./)+)(${higher.join('|')})(/|$)`,
              message: `The ${feature} domain cannot import ${higher.join(', ')}: move the shared piece down.`,
            },
          ]
        : []),
    ];
  }
  if (['components', 'hooks', 'lib'].some((part) => within(dir, `apps/frontend/src/${part}`)))
    return [
      ...integrationImports,
      {
        regex: '^(@/|(\\.\\./)+)(features|pages)/',
        message:
          'Shared frontend code cannot depend on features or pages; move it into the feature.',
      },
    ];
  return integrationImports;
}
function boundaryPatterns(dir, backend, file) {
  const patterns = [
    ...inheritedImports(dir, backend),
    ...folderPatterns(dir, backend ? backendFolders : frontendFolders, file),
  ];
  if (backend) {
    const module = backendModules.find((name) => within(dir, `${backendRoot}/${name}`));
    if (module && dir !== `${backendRoot}/${module}`) {
      const entry = directPath(dir, `${backendRoot}/${module}/index`);
      patterns.push({
        regex: `^${escapeRegex(entry)}(?:\\.js)?$`,
        message: 'A subfolder cannot import its module root index.',
      });
    }
  } else {
    // Domain catalogs load only the active language; only their two aggregators may cross this boundary.
    for (const folder of messageFolders) {
      const feature = dirname(folder);
      if (within(dir, feature)) continue;
      const allowed =
        file === 'apps/frontend/src/i18n/domain-catalogs.en.ts'
          ? ['en']
          : file === 'apps/frontend/src/i18n/domain-catalogs.pt-br.ts'
            ? ['pt-BR']
            : [];
      const remainder = allowed.length > 0 ? `(?:[^/]+/.+|${exceptNames(allowed)})` : '.+';
      for (const path of [
        directPath(dir, folder),
        `@/${folder.slice('apps/frontend/src/'.length)}`,
      ])
        patterns.push({
          regex: `^${escapeRegex(path)}/${remainder}$`,
          message: 'Import translations only from the matching domain catalog.',
        });
    }
  }
  return patterns;
}
const boundaryOverrides = backendSourceDirs
  .map((dir) => [dir, true])
  .concat(frontendSourceDirs.map((dir) => [dir, false]))
  .flatMap(([dir, backend]) => {
    const special = Object.keys(splitEntries).filter((file) => dirname(file) === dir);
    if (dir === 'apps/frontend/src/i18n')
      special.push(
        'apps/frontend/src/i18n/domain-catalogs.en.ts',
        'apps/frontend/src/i18n/domain-catalogs.pt-br.ts',
      );
    return [
      {
        files: [`${dir}/*.${src}`],
        excludeFiles: ['**/*.test.*', '**/*.spec.*', ...special],
        rules: restrict(boundaryPatterns(dir, backend, '')),
      },
    ].concat(
      special.map((file) => ({
        files: [file],
        rules: restrict(boundaryPatterns(dir, backend, file)),
      })),
    );
  });

export default {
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
    // Bun includes additional checks in these categories. Keep the existing React and
    // Unicorn policy when loading the same configuration in the new linter.
    'react/capitalized-calls': 'off',
    'react/globals': 'off',
    'react/immutability': 'off',
    'react/memo-dependencies': 'off',
    'react/refs': 'off',
    'unicorn/no-useless-undefined': 'off',
    // Counts runtime dependencies only: a type import adds no coupling at run time. Composition
    // roots, tests, test support, benchmarks and generated files are exempt below.
    'import/max-dependencies': ['error', { max: 10, ignoreTypeImports: true }],
    // Type-only imports add no run-time coupling, so they do not close a cycle. The cycles that
    // predate this rule are exempt file by file in the overrides, from the baseline that
    // `scripts/ci/import-cycle-ratchet.mjs` keeps; new cycles fail here.
    'import/no-cycle': ['error', { ignoreTypes: true }],
    // A new await in a loop says why it must run in turn, in a disable comment.
    'eslint/no-await-in-loop': 'error',
    // Render callback properties are invoked as functions by their hosts.
    'react/no-unstable-nested-components': ['error', { allowAsProps: true }],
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
    'typescript/require-await': 'off',
    'oxc/no-async-endpoint-handlers': 'off',
    // FastifyReply is a thenable, so `return reply.code(...).send(...)` inside try/catch trips this.
    'typescript/return-await': 'off',
    // Pedantic / style type-aware rules that fight concise React callbacks, truthiness, `Record<string, unknown>`, or Vitest mocks.
    'typescript/consistent-return': 'off',
    'typescript/no-base-to-string': 'off',
    'typescript/no-confusing-void-expression': 'off',
    'typescript/no-deprecated': 'off',
    'typescript/no-meaningless-void-operator': 'off',
    'typescript/no-redundant-type-constituents': 'off',
    'typescript/no-unnecessary-boolean-literal-compare': 'off',
    'typescript/no-unnecessary-template-expression': 'off',
    'typescript/no-unnecessary-type-arguments': 'off',
    'typescript/no-unnecessary-type-assertion': 'off',
    'typescript/no-unnecessary-type-conversion': 'off',
    'typescript/no-unnecessary-type-parameters': 'off',
    'typescript/no-unsafe-argument': 'off',
    'typescript/no-unsafe-assignment': 'off',
    'typescript/no-unsafe-call': 'off',
    'typescript/no-unsafe-member-access': 'off',
    'typescript/no-unsafe-return': 'off',
    'typescript/no-unsafe-type-assertion': 'off',
    'typescript/no-useless-default-assignment': 'off',
    'typescript/prefer-includes': 'off',
    'typescript/prefer-nullish-coalescing': 'off',
    'typescript/prefer-readonly-parameter-types': 'off',
    'typescript/strict-boolean-expressions': 'off',
    'typescript/strict-void-return': 'off',
    'typescript/unbound-method': 'off',
    // `node:test`'s `test()` / `it()` / `describe()` return promises that the runner tracks.
    'typescript/no-floating-promises': [
      'error',
      {
        allowForKnownSafeCalls: [
          {
            from: 'package',
            name: ['test', 'it', 'describe', 'before', 'after', 'beforeEach', 'afterEach'],
            package: 'node:test',
          },
        ],
      },
    ],
    // A `default` branch intentionally handles remaining union variants.
    'typescript/switch-exhaustiveness-check': [
      'error',
      { considerDefaultExhaustiveForUnions: true },
    ],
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
  jsPlugins: ['./scripts/lint/homora.mjs'],
  overrides: [
    {
      files: ['clients/mobile/src/ui/icons.tsx'],
      // The icon factory is private and every export is a component.
      rules: { 'react/only-export-components': 'off' },
    },
    {
      files: ['apps/frontend/src/**/*.{jsx,tsx}', 'packages/widgets/src/**/*.{jsx,tsx}'],
      rules: { 'homora/shared-controls': 'error' },
    },
    {
      files: [
        '**/*.{test,spec}.{jsx,tsx}',
        '**/{test-support,fixtures,__fixtures__}/**',
        '**/*.fixture.{jsx,tsx}',
      ],
      rules: { 'homora/shared-controls': 'off' },
    },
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
        'apps/backend/src/modules/agents/mcp/create-mcp.ts',
        'apps/backend/src/modules/agents/proposals/index.ts',
        'apps/frontend/src/App.tsx',
        'apps/frontend/src/app-routes.tsx',
        // The signed-in frame wires the shell. The entrance is one more piece, not a reason to split it.
        'apps/frontend/src/features/shell/app-shell.tsx',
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
        // Upstream names a variant prop `size`, which explicit-length-check reads as a collection,
        // and the context value is the object shadcn passes through.
        'react/jsx-no-constructed-context-values': 'off',
        'unicorn/explicit-length-check': 'off',
      },
    },
    {
      // The cycles these files were part of on main. Removing one from the baseline is the ratchet:
      // `scripts/test/import-cycle-ratchet.test.mjs` fails when a file joins a cycle or leaves one.
      files: cycleBaseline,
      rules: { 'import/no-cycle': 'off' },
    },
    ...boundaryOverrides,
  ],
};
