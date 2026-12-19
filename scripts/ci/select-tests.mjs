// Selects the test files a diff can reach. Prints one file per line, or the word ALL when the
// whole suite must run. Usage: bun scripts/ci/select-tests.mjs [--base <ref>] [--files a,b,c]
//
// Layers:
//  1. Full-run triggers: files that are not imported by tests but can change any result
//     (lockfile, package manifests, configs, test setup, CI scripts, migrations, generated data).
//  2. The touched workspaces and their transitive dependents, including tests in the changed
//     workspace. This also covers conditional and dynamic imports across workspace boundaries.
import { execFileSync } from 'node:child_process';
import { globSync, readdirSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const args = process.argv.slice(2);
const opt = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
const baseRef = opt('--base') ?? 'origin/main';
const sh = (cmd, a) =>
  execFileSync(cmd, a, {
    encoding: 'utf8',
    maxBuffer: 1 << 26,
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim();
const lines = (s) => s.split('\n').filter(Boolean);
// Compare with the point where the branch left the base, not with the base's current tip.
const base = opt('--files') ? baseRef : sh('git', ['merge-base', 'HEAD', baseRef]);
const changed = opt('--files')
  ? opt('--files').split(',')
  : [
      ...new Set([
        ...lines(sh('git', ['diff', '--name-only', base])),
        ...lines(sh('git', ['ls-files', '--others', '--exclude-standard'])),
      ]),
    ];

const FULL_TRIGGERS = [
  /(^|\/)package\.json$/,
  /^bun\.lock$/,
  /^bunfig\.toml$/,
  /(^|\/)tsconfig[^/]*\.json$/,
  /(^|\/)vite\.config\./,
  /^turbo\.json$/,
  /^\.(?:bun-version|nvmrc)$/,
  /^test\.setup\./,
  /^packages\/db\/migrations\//,
  /^scripts\/ci\//,
  /^\.github\/(workflows|actions)\//,
];
const trigger = changed.find((f) => FULL_TRIGGERS.some((re) => re.test(f)));
if (trigger) {
  console.error(`full run: ${trigger}`);
  console.log('ALL');
  process.exit(0);
}

// Workspace graph.
const workspaces = [];
for (const root of ['apps', 'packages']) {
  for (const dir of readdirSync(root)) {
    const file = join(root, dir, 'package.json');
    if (!existsSync(file)) continue;
    const pkg = JSON.parse(readFileSync(file, 'utf8'));
    const deps = { ...pkg.dependencies, ...pkg.devDependencies, ...pkg.peerDependencies };
    workspaces.push({ dir: `${root}/${dir}`, name: pkg.name, deps: Object.keys(deps) });
  }
}
const dependentsOf = (name, seen = new Set()) => {
  for (const w of workspaces) {
    if (w.deps.includes(name) && !seen.has(w.name)) {
      seen.add(w.name);
      dependentsOf(w.name, seen);
    }
  }
  return seen;
};

const allTests = globSync(['apps/**/*.test.{ts,tsx}', 'packages/**/*.test.{ts,tsx}'], {
  exclude: ['**/node_modules/**', '**/dist/**'],
}).map((file) => file.replaceAll('\\', '/'));
const selected = new Set();
const touched = workspaces.filter((w) => changed.some((f) => f.startsWith(`${w.dir}/`)));
for (const w of touched) {
  const names = dependentsOf(w.name, new Set([w.name]));
  for (const target of workspaces.filter((x) => names.has(x.name)))
    for (const t of allTests) if (t.startsWith(`${target.dir}/`)) selected.add(t);
}

console.error(`changed=${changed.length} selected=${selected.size}/${allTests.length}`);
console.log([...selected].sort((left, right) => left.localeCompare(right)).join('\n') || 'NONE');
