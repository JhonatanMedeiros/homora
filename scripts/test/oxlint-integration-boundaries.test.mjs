import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { cp, mkdir, mkdtemp, readdir, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { after, before, test } from 'node:test';
import { promisify } from 'node:util';

const run = promisify(execFile);
const repo = resolve(import.meta.dirname, '../..');
let sandbox;

// oxlint picks the rules from the file path, so each probe is written at the real path inside a
// temporary tree that holds the real config and the integration descriptors it reads. Nothing is
// written into the repository, where the other script tests scan the same folders in parallel.
before(async () => {
  sandbox = await mkdtemp(join(tmpdir(), 'homora-oxlint-boundaries-'));
  await cp(join(repo, 'oxlint.config.ts'), join(sandbox, 'oxlint.config.ts'));
  // The config reads the import-cycle baseline next to it.
  await mkdir(join(sandbox, 'scripts/ci'), { recursive: true });
  await cp(
    join(repo, 'scripts/ci/import-cycle-baseline.json'),
    join(sandbox, 'scripts/ci/import-cycle-baseline.json'),
  );
  await cp(join(repo, 'scripts/lint'), join(sandbox, 'scripts/lint'), { recursive: true });
  await symlink(join(repo, 'node_modules'), join(sandbox, 'node_modules'), 'dir');
  const source = join(repo, 'packages/integrations/src/integrations');
  const integrationRoot = join(sandbox, 'packages/integrations/src/integrations');
  await mkdir(integrationRoot, { recursive: true });
  await Promise.all(
    (await readdir(source, { withFileTypes: true }))
      .filter((entry) => entry.isDirectory())
      .map(async (entry) => {
        const target = join(integrationRoot, entry.name);
        await mkdir(target, { recursive: true });
        await cp(
          join(source, entry.name, 'integration.json'),
          join(target, 'integration.json'),
        ).catch((error) => {
          if (error.code !== 'ENOENT') throw error;
        });
      }),
  );
});
after(() => rm(sandbox, { recursive: true, force: true }));

let probe = 0;
async function lint(file, source) {
  const target = join(sandbox, file.replace(/boundary-probe/, `boundary-probe-${probe++}`));
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, source);
  const { stdout } = await run(process.execPath, ['lint', '--no-script', '-f', 'json', target], {
    cwd: sandbox,
    maxBuffer: 1 << 24,
  }).catch((error) => error);
  return JSON.parse(stdout).diagnostics;
}

async function restricted(file, source) {
  return (await lint(file, source)).filter((d) => d.code === 'eslint(no-restricted-imports)');
}

test('oxlint requires shared JSX controls in product code and permits native exceptions', async () => {
  const source = 'export const controls = <><button /><input /><select /><textarea /></>;';
  const diagnostics = async (file, code = source) =>
    (await lint(file, code)).filter((d) => d.code === 'homora(shared-controls)');
  assert.equal((await diagnostics('apps/frontend/src/boundary-probe.tsx')).length, 4);
  assert.equal((await diagnostics('packages/widgets/src/boundary-probe.tsx')).length, 4);
  assert.equal((await diagnostics('apps/frontend/src/boundary-probe.test.tsx')).length, 0);
  assert.equal((await diagnostics('apps/frontend/src/fixtures/boundary-probe.tsx')).length, 0);
  assert.equal((await diagnostics('packages/ui/src/components/boundary-probe.tsx')).length, 0);
  assert.equal(
    (
      await diagnostics(
        'apps/frontend/src/boundary-probe.tsx',
        [
          'export const control = (',
          '  // oxlint-disable-next-line homora/shared-controls -- Documented native exception.',
          '  <input type="file" />',
          ');',
        ].join('\n'),
      )
    ).length,
    0,
  );
});

test('oxlint enforces integration imports without blocking test helpers or capability rules', async () => {
  const sdk = 'packages/integrations/src/boundary-probe.ts';
  const widget = 'packages/widgets/src/boundary-probe.test.ts';
  const backend = 'apps/backend/src/boundary-probe.ts';
  const frontend = 'apps/frontend/src/boundary-probe.ts';
  assert.equal((await restricted(sdk, "import type { DB } from '@homora/db';")).length, 1);
  assert.equal((await restricted(sdk, "import { isVmid } from '@homora/shared';")).length, 0);
  assert.equal(
    (
      await restricted(
        'packages/shared/src/boundary-probe.ts',
        "import type { X } from '@homora/integrations';",
      )
    ).length,
    1,
  );
  assert.equal(
    (await restricted(widget, "import type { X } from '@homora/integrations';")).length,
    1,
  );
  assert.equal(
    (await restricted(widget, "import type { X } from '../../integrations/src/index.js';")).length,
    1,
  );
  assert.equal((await restricted(widget, "import type { X } from './index.js';")).length, 0);
  assert.equal(
    (await restricted(sdk, "import type { DB } from '../../../apps/backend/src/db.js';")).length,
    1,
  );
  assert.equal(
    (
      await restricted(
        'packages/integrations/src/boundary-probe.test.ts',
        "import type { DB } from '../../../apps/backend/src/db.js';",
      )
    ).length,
    1,
  );
  assert.equal(
    (
      await restricted(
        backend,
        "import type { T } from '@homora/integrations/definitions/uptime-kuma';",
      )
    ).length,
    1,
  );
  assert.equal(
    (await restricted(frontend, "import type { T } from '@homora/integrations/proxmox/inventory';"))
      .length,
    1,
  );
  assert.equal(
    (
      await restricted(
        'apps/backend/src/boundary-probe.test.ts',
        "import type { T } from '@homora/integrations/proxmox/inventory';",
      )
    ).length,
    0,
  );
  assert.equal(
    (await restricted(backend, "import type { T } from './modules/monitoring/probe.js';")).length,
    1,
  );
  assert.equal(
    (await restricted(backend, "import type { T } from '@homora/integrations/backend';")).length,
    0,
  );
});

test('oxlint rejects React and application imports in compiled widget modules', async () => {
  const file = 'packages/widgets/src/widgets/example/boundary-probe.ts';
  assert.equal((await restricted(file, "import React from 'react';")).length, 1);
  assert.equal((await restricted(file, "import { Button } from '@homora/ui';")).length, 1);
  assert.equal(
    (await restricted(file, "import x from '../../../../../apps/backend/src/index.js';")).length,
    1,
  );
  assert.equal(
    (
      await restricted(
        'packages/widgets/src/widgets/example/ui/boundary-probe.tsx',
        "import React from 'react';",
      )
    ).length,
    0,
  );
});

test('every backend module is imported only through its index', async () => {
  const config = await readFile(join(repo, 'oxlint.config.ts'), 'utf8');
  const listed = [...config.match(/backendModules = \[([^\]]*)\]/u)[1].matchAll(/'([^']+)'/gu)].map(
    ([, name]) => name,
  );
  const folders = (await readdir(join(repo, 'apps/backend/src/modules'), { withFileTypes: true }))
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name);
  assert.deepEqual(new Set(listed), new Set(folders));

  const inModule = 'apps/backend/src/modules/pages/boundary-probe.ts';
  const cases = [
    [inModule, "import { x } from '../services/service-tags.js';", 1],
    [inModule, "import { x } from '../services/transfer/index.js';", 1],
    [inModule, "import { x } from '../services/index.js';", 0],
    [inModule, "import { x } from './pages.js';", 0],
    [inModule, "import { x } from '../../core/network/network-request.js';", 1],
    [inModule, "import { x } from '../../core/network/index.js';", 0],
    [inModule, "import type { T } from '@homora/integrations/backend';", 0],
    ['apps/backend/src/boundary-probe.ts', "import { x } from './modules/auth/auth.js';", 1],
    ['apps/backend/src/core/boundary-probe.ts', "import { x } from '../modules/auth/index.js';", 1],
    ['apps/backend/src/core/boundary-probe.ts', "import { x } from './http/errors.js';", 0],
    [
      'apps/backend/bench/boundary-probe.ts',
      "import { x } from '../src/modules/auth/index.js';",
      0,
    ],
    // Tests may reach into a module to mock one of its files, except monitoring and discovery.
    ['apps/backend/src/boundary-probe.test.ts', "import { x } from './modules/auth/auth.js';", 0],
    [
      'apps/backend/src/boundary-probe.test.ts',
      "import { x } from './modules/monitoring/probes.js';",
      1,
    ],
  ];
  const results = await Promise.all(cases.map(([file, source]) => restricted(file, source)));
  assert.deepEqual(
    results.map((found) => found.length),
    cases.map(([, , expected]) => expected),
  );
});

test('every web feature domain imports only the domains below it', async () => {
  const config = await readFile(join(repo, 'oxlint.config.ts'), 'utf8');
  const listed = [...config.match(/webDomains = \[([^\]]*)\]/u)[1].matchAll(/'([^']+)'/gu)].map(
    ([, name]) => name,
  );
  const folders = (await readdir(join(repo, 'apps/frontend/src/features'), { withFileTypes: true }))
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name);
  assert.deepEqual(new Set(listed), new Set(folders));

  const catalog = 'apps/frontend/src/features/catalog/boundary-probe.ts';
  const home = 'apps/frontend/src/features/workspace/home/boundary-probe.ts';
  const cases = [
    [catalog, "import { x } from '@/features/topology/hosts';", 0],
    [catalog, "import { x } from '@/features/workspace/service-card';", 1],
    [catalog, "import { x } from '../workspace/service-card';", 1],
    [catalog, "import { x } from './transfer/transfer-model';", 0],
    [home, "import { x } from '@/features/catalog/service-form';", 0],
    [home, "import { x } from '../../settings/account/profile';", 1],
    [home, "import { x } from '../summary/summary-grid';", 0],
    ['apps/frontend/src/features/shell/boundary-probe.ts', "import { x } from '@/pages/x';", 1],
    // Tests compose screens from any domain.
    [
      'apps/frontend/src/features/catalog/boundary-probe.test.ts',
      "import { x } from '@/features/shell/x';",
      0,
    ],
  ];
  const results = await Promise.all(cases.map(([file, source]) => restricted(file, source)));
  assert.deepEqual(
    results.map((found) => found.length),
    cases.map(([, , expected]) => expected),
  );
});

test('subfolder entry points protect siblings while allowing tests and split entries', async () => {
  const monitoring = 'apps/backend/src/modules/monitoring';
  await mkdir(join(sandbox, monitoring, 'heartbeats'), { recursive: true });
  await mkdir(join(sandbox, monitoring, 'incidents'), { recursive: true });
  const sibling = `${monitoring}/heartbeats/boundary-probe.ts`;
  assert.equal(
    (await restricted(sibling, "import type { X } from '../incidents/internal.js';")).length,
    1,
  );
  assert.equal(
    (await restricted(sibling, "import type { X } from '../incidents/index.js';")).length,
    0,
  );
  assert.equal((await restricted(sibling, "import type { X } from '../index.js';")).length, 1);
  assert.equal(
    (
      await restricted(
        sibling.replace('.ts', '.test.ts'),
        "import type { X } from '../incidents/internal.js';",
      )
    ).length,
    0,
  );
  assert.equal((await restricted(sibling, "void import('../incidents/internal.js');")).length, 1);

  const catalog = 'apps/frontend/src/features/catalog';
  await mkdir(join(sandbox, catalog, 'icons'), { recursive: true });
  const lazy = "void import('./icons/icon-library-dialog');";
  assert.equal((await restricted(`${catalog}/icon-picker.tsx`, lazy)).length, 0);
  assert.equal((await restricted(`${catalog}/boundary-probe.tsx`, lazy)).length, 1);
});

test('only the matching locale aggregator imports another feature catalog', async () => {
  const catalog = 'apps/frontend/src/features/catalog';
  await mkdir(join(sandbox, catalog, 'messages'), { recursive: true });
  await mkdir(join(sandbox, 'apps/frontend/src/i18n'), { recursive: true });
  const english = "import type { T } from '@/features/catalog/messages/en';";
  assert.equal(
    (await restricted('apps/frontend/src/i18n/domain-catalogs.en.ts', english)).length,
    0,
  );
  assert.equal(
    (await restricted('apps/frontend/src/i18n/domain-catalogs.pt-br.ts', english)).length,
    1,
  );
  assert.equal((await restricted('apps/frontend/src/pages/boundary-probe.ts', english)).length, 1);
  assert.equal((await restricted(`${catalog}/boundary-probe.ts`, english)).length, 0);
});
