import { configDefaults, defineConfig } from 'vitest/config';
import { globSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const include = ['apps/**/*.test.{ts,tsx}', 'packages/**/*.test.{ts,tsx}'];

// Test files share one module graph per worker (`isolate: false`), so the app is not reloaded for
// every file. `vi.mock` cannot work in that mode: a module that an earlier file already loaded keeps
// its real imports. Files that mock modules therefore run in their own project with isolation.
// Non-mocking files are split by environment (`node` vs `happy-dom`): mixing environments inside one
// shuffled project forces Vitest to respawn a worker (~100 times per shard) whenever a worker
// switches between `node` and `happy-dom`, discarding the shared module graph.
// Both splits are detected from the sources, so new files need no list entry.
const allTests = globSync(include, {
  exclude: (name) => name === 'node_modules' || name === 'dist',
}).map((file) => file.split('\\').join('/'));
const sources = new Map(allTests.map((file) => [file, readFileSync(file, 'utf8')]));
const mocksModules = allTests.filter((file) => /\bvi\.(mock|doMock)\(/.test(sources.get(file)!));
const mocking = new Set(mocksModules);
const happyDom = allTests.filter(
  (file) => !mocking.has(file) && /@vitest-environment\s+happy-dom\b/.test(sources.get(file)!),
);

// Workspace packages are read from source (`@homora/source` in their exports), so tests never
// depend on a stale or missing `dist`. The other conditions are Vite's defaults.
const sourceCondition = '@homora/source';
const shared = {
  resolve: {
    alias: { '@': fileURLToPath(new URL('./apps/frontend/src', import.meta.url)) },
    conditions: [sourceCondition, 'module', 'browser', 'development|production'],
  },
  ssr: { resolve: { conditions: [sourceCondition, 'module', 'node', 'development|production'] } },
  test: { setupFiles: ['./vitest.setup.ts'], testTimeout: 15_000 },
};

export default defineConfig({
  ...shared,
  test: {
    ...shared.test,
    projects: [
      {
        ...shared,
        test: {
          ...shared.test,
          name: 'shared',
          include,
          exclude: [...configDefaults.exclude, ...mocksModules, ...happyDom],
          isolate: false,
          sequence: { groupOrder: 0 },
        },
      },
      {
        ...shared,
        test: {
          ...shared.test,
          name: 'shared-dom',
          environment: 'happy-dom',
          include: happyDom,
          isolate: false,
          sequence: { groupOrder: 1 },
        },
      },
      {
        ...shared,
        test: {
          ...shared.test,
          name: 'isolated',
          include: mocksModules,
          sequence: { groupOrder: 2 },
        },
      },
    ],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html'],
      include: [
        'packages/shared/src/**/*.ts',
        'packages/utils/src/**/*.ts',
        'packages/db/src/**/*.ts',
      ],
    },
  },
});
