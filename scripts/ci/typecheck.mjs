// Type-checks the whole workspace with Bun. Every project resolves sibling packages
// from source through the `@homora/source` condition, so nothing is built first and all projects
// are checked in parallel. Projects are discovered, so a new one needs no change here; the
// end-to-end tests have their own project.
import { spawn } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';

const run = (project) =>
  new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ['check', '--no-script', '-p', project], {
      stdio: 'inherit',
    });
    child.on('error', reject);
    child.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`${project} failed`))));
  });
const found = (root, file) =>
  readdirSync(root)
    .map((dir) => `${root}/${dir}/${file}`)
    .filter((path) => existsSync(path));

await Promise.all([
  ...[...found('apps', 'tsconfig.json'), ...found('packages', 'tsconfig.json')].map((project) =>
    run(project),
  ),
  ...found('packages', 'tsconfig.tests.json').map((project) => run(project)),
  run('e2e/tsconfig.json'),
]);
