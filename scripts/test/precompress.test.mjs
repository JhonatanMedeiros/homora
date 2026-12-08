import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { brotliDecompressSync, gunzipSync } from 'node:zlib';
import { precompress } from '../../docker/precompress.mjs';

test('precompress writes gzip and brotli copies of large text files only', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'homora-precompress-'));
  try {
    const script = 'export const answer = 42;\n'.repeat(200);
    await mkdir(join(directory, 'assets'));
    await writeFile(join(directory, 'assets', 'index.js'), script);
    await writeFile(join(directory, 'assets', 'font.woff2'), script);
    await writeFile(join(directory, 'small.svg'), '<svg/>');

    await precompress(directory);

    assert.deepEqual((await readdir(join(directory, 'assets'))).toSorted(), [
      'font.woff2',
      'index.js',
      'index.js.br',
      'index.js.gz',
    ]);
    assert.deepEqual((await readdir(directory)).toSorted(), ['assets', 'small.svg']);
    const read = (name) => readFile(join(directory, 'assets', name));
    assert.equal(gunzipSync(await read('index.js.gz')).toString(), script);
    assert.equal(brotliDecompressSync(await read('index.js.br')).toString(), script);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
