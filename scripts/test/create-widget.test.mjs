import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cp, mkdir, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createWidget } from '../create-widget.mjs';

const repo = resolve(import.meta.dirname, '../..');
test('creates and registers a widget once, rejecting invalid names', async () => {
  const root = await mkdtemp(join(tmpdir(), 'homora-widget-'));
  try {
    await Promise.all(
      [
        'packages/widgets/src/registry.ts',
        'packages/widgets/src/translations.en.ts',
        'packages/widgets/src/translations.pt-br.ts',
        'packages/widgets/src/ui/registry.tsx',
        'packages/widgets/package.json',
      ].map(async (path) => {
        await mkdir(join(root, path, '..'), { recursive: true });
        await cp(join(repo, path), join(root, path));
      }),
    );
    await mkdir(join(root, 'packages/widgets/src/widgets'), { recursive: true });
    const target = await createWidget(root, 'test-generated-widget');
    assert.match(await readFile(join(target, 'definition.ts'), 'utf8'), /test-generated-widget/);
    const registered = [
      'packages/widgets/src/registry.ts',
      'packages/widgets/src/translations.en.ts',
      'packages/widgets/src/translations.pt-br.ts',
      'packages/widgets/src/ui/registry.tsx',
    ];
    const contents = await Promise.all(
      registered.map((path) => readFile(join(root, path), 'utf8')),
    );
    for (const content of contents) assert.match(content, /test-generated-widget/);
    const manifest = JSON.parse(
      await readFile(join(root, 'packages/widgets/package.json'), 'utf8'),
    );
    assert.equal(manifest.exports['./test-generated-widget/ui'], undefined);
    const before = await readFile(join(root, 'packages/widgets/src/registry.ts'), 'utf8');
    await assert.rejects(createWidget(root, 'test-generated-widget'));
    assert.equal(await readFile(join(root, 'packages/widgets/src/registry.ts'), 'utf8'), before);
    await assert.rejects(createWidget(root, 'x'));
    await assert.rejects(createWidget(root, '../bad'));
    await assert.rejects(createWidget(root, 'UPPER'));
    await assert.rejects(createWidget(root, 'a--b'));
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
