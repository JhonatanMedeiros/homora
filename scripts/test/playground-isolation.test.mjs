import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { test } from 'node:test';

const root = resolve(import.meta.dirname, '../..');
const frontendDir = join(root, 'apps/frontend');
const playgroundDir = join(root, 'apps/playground');

function readAllTextFiles(dir) {
  if (!existsSync(dir)) return [];
  const results = [];
  for (const entry of readdirSync(dir, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue;
    if (!/\.(?:js|mjs|css|html)$/.test(entry.name)) continue;
    const full = join(entry.parentPath, entry.name);
    results.push({ path: full, text: readFileSync(full, 'utf8') });
  }
  return results;
}

test('production frontend entry and Vite config do not reference playground code or demo auth paths', () => {
  const mainSrc = readFileSync(join(frontendDir, 'src/main.tsx'), 'utf8');
  const appSrc = readFileSync(join(frontendDir, 'src/App.tsx'), 'utf8');
  const viteConfig = readFileSync(join(frontendDir, 'vite.config.ts'), 'utf8');

  for (const [label, source] of [
    ['src/main.tsx', mainSrc],
    ['src/App.tsx', appSrc],
    ['vite.config.ts', viteConfig],
  ]) {
    assert.equal(source.includes('playground'), false, `${label} must not reference playground`);
    assert.equal(
      source.includes('registerPlaygroundRuntime'),
      false,
      `${label} must not register playground runtime`,
    );
    assert.equal(
      source.includes('configureApiClient'),
      false,
      `${label} must not override API client transport`,
    );
  }
  assert.equal(
    existsSync(join(frontendDir, 'src/playground')),
    false,
    'apps/frontend must not contain playground sources',
  );
  assert.equal(
    existsSync(join(frontendDir, 'playground.html')),
    false,
    'apps/frontend must not contain playground.html',
  );
});

test('apps/playground/index.html uses shared design tokens and never reads installed Homora theme key', () => {
  const html = readFileSync(join(playgroundDir, 'index.html'), 'utf8');
  const tokens = JSON.parse(readFileSync(join(root, 'packages/design-tokens/tokens.json'), 'utf8'));

  for (const theme of [tokens.light, tokens.dark]) {
    for (const role of ['background', 'ink', 'ember']) {
      assert.ok(html.includes(theme[role]), `index.html must include shared token ${role}`);
    }
  }
  assert.ok(html.includes('homora-playground:v1:homora-theme'));
  assert.equal(html.includes("getItem('homora-theme')"), false);
});

test('built production dist (when present) never includes playground simulation code', () => {
  const prodDist = join(frontendDir, 'dist');
  if (!existsSync(prodDist)) return;
  const files = readAllTextFiles(prodDist);
  assert.ok(files.length > 0, 'dist should contain built assets');
  for (const file of files) {
    assert.equal(
      file.text.includes('homora-playground:v1:'),
      false,
      `${file.path} must not contain playground storage prefix`,
    );
    assert.equal(
      file.text.includes('Simulated Playground'),
      false,
      `${file.path} must not contain playground UI copy`,
    );
  }
});

test('built playground dist (when present) contains no backend libraries or auth preload', () => {
  const pgDist = join(playgroundDir, 'dist');
  if (!existsSync(pgDist)) return;
  const indexHtml = readFileSync(join(pgDist, 'index.html'), 'utf8');
  assert.equal(
    indexHtml.includes('/api/auth/status'),
    false,
    'playground index.html must not preload /api/auth/status',
  );
  const files = readAllTextFiles(pgDist);
  assert.ok(files.length > 0, 'apps/playground/dist should contain built assets');
  for (const file of files) {
    assert.equal(file.text.includes('node:sqlite'), false, `${file.path} must not bundle sqlite`);
    assert.equal(file.text.includes('drizzle-orm'), false, `${file.path} must not bundle drizzle`);
    assert.equal(
      file.text.includes('better-auth'),
      false,
      `${file.path} must not bundle better-auth`,
    );
  }
});
