import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';

/** The lines of one Dockerfile stage, with the stages it is built from. */
async function stageWithParents(name) {
  const dockerfile = await readFile('Dockerfile', 'utf8');
  const stages = new Map(
    dockerfile
      .split(/^(?=FROM )/m)
      .map((text) => ({ match: /^FROM (\S+) AS (\S+)/.exec(text), text }))
      .filter(({ match }) => match)
      .map(({ match, text }) => [match[2], { parent: match[1], text }]),
  );
  let text = '';
  for (let stage = stages.get(name); stage; stage = stages.get(stage.parent)) text += stage.text;
  return text;
}

/** Scripts the guides tell people to run inside the container. */
async function documentedScripts() {
  const files = (await readdir('docs', { recursive: true }))
    .filter((file) => file.endsWith('.md') && !file.includes('.vitepress'))
    .map((file) => join('docs', file));
  const texts = await Promise.all(['README.md', ...files].map((file) => readFile(file, 'utf8')));
  const found = new Set();
  for (const text of texts)
    for (const [, script] of text.matchAll(/exec backend\s+bun\s+(scripts\/[\w-]+\.mjs)/g))
      found.add(script);
  return [...found].sort((left, right) => left.localeCompare(right));
}

test('the images carry every script the guides run inside the container', async () => {
  const scripts = await documentedScripts();
  // Guards the search itself: these are documented today.
  for (const expected of ['scripts/auth-reset.mjs', 'scripts/css-reset.mjs'])
    assert.ok(scripts.includes(expected), expected);
  // `compose.yml` and the release image are built from `homora`.
  const targets = ['backend', 'homora'];
  const copies = await Promise.all(
    targets.map(async (target) =>
      (await stageWithParents(target))
        .split('\n')
        .filter((line) => line.startsWith('COPY ') && line.includes(' /app/scripts/'))
        .join('\n'),
    ),
  );
  for (const [index, target] of targets.entries())
    for (const script of scripts) assert.ok(copies[index].includes(script), `${target}: ${script}`);
});

// The image has no workspace around the scripts, so they rely on Node itself. The one exception is
// the backend's own build, which the image carries at /app/apps/backend (the rehearsal command
// shares its checks with the Settings screen instead of keeping a second copy).
test('the scripts run in the container import nothing but Node and the backend build', async () => {
  const scripts = await documentedScripts();
  const sources = await Promise.all(scripts.map((script) => readFile(script, 'utf8')));
  for (const [index, script] of scripts.entries())
    for (const [, from] of sources[index].matchAll(/(?:\bfrom\s+|\bimport\(\s*)['"]([^'"]+)['"]/g))
      assert.ok(
        from.startsWith('node:') || from.startsWith('../apps/backend/dist/'),
        `${script}: ${from}`,
      );
});

test('the backend image keeps its build where the scripts import it from', async () => {
  const backend = await stageWithParents('backend');
  assert.match(backend, /^COPY --from=prod --chown=bun:bun \/app \/app$/mu);
  assert.match(
    backend,
    /^CMD \["bun", "--aot-program-file", "apps\/backend\/dist\/server\.aot"\]$/mu,
  );
});

// Compiled any other way, modules move to a virtual folder: a relative database path stops the
// server from starting and /app/.env is silently ignored.
test('the ahead-of-time server keeps its modules at their paths on disk', async () => {
  const production = await stageWithParents('prod');
  assert.match(production, /^RUN bun build .*--aot .*--compile-in-place/mu);
});

test('the deps stage copies every workspace package manifest including packages/utils', async () => {
  const deps = await stageWithParents('deps');
  assert.match(deps, /^COPY packages\/utils\/package\.json \.\/packages\/utils\/package\.json$/mu);
  const entries = await readdir('packages', { withFileTypes: true });
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const line = `COPY packages/${entry.name}/package.json ./packages/${entry.name}/package.json`;
    assert.ok(deps.includes(line), `deps stage missing: ${line}`);
  }
});

test('the combined image configures the backend to trust only its loopback proxy', async () => {
  const source = await readFile('docker/start.mjs', 'utf8');
  assert.match(source, /HOMORA_TRUST_PROXY:\s*'127\.0\.0\.1'/u);
});

test('the production image copies migrations without schema snapshots', async () => {
  const production = await stageWithParents('prod');
  assert.match(production, /^COPY packages\/db\/migrations\/\*\.sql /mu);
  assert.match(production, /^COPY packages\/db\/migrations\/meta\/_journal\.json /mu);
  assert.doesNotMatch(production, /^COPY .*packages\/db\/migrations\/? /mu);
});
