// Type-checks the whole workspace with the native compiler. Every project resolves sibling packages
// from source through the `@homora/source` condition, so nothing is built first and all projects
// are checked in parallel. Projects are discovered, so a new one needs no change here; the
// end-to-end tests have their own project.
import { spawn } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';

const tsc = new URL('../../node_modules/.bin/tsc', import.meta.url).pathname;
const run = (cmd, args) =>
  new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { stdio: 'inherit' });
    child.on('close', (code) =>
      code === 0 ? resolve() : reject(new Error(`${args.join(' ')} failed`)),
    );
  });
const found = (root, file) =>
  readdirSync(root)
    .map((dir) => `${root}/${dir}/${file}`)
    .filter((path) => existsSync(path));

await Promise.all([
  ...[...found('apps', 'tsconfig.json'), ...found('packages', 'tsconfig.json')].map((project) =>
    run(tsc, ['-p', project, '--noEmit']),
  ),
  ...found('packages', 'tsconfig.tests.json').map((project) => run(tsc, ['-p', project])),
  run(tsc, ['-p', 'e2e/tsconfig.json']),
]);
