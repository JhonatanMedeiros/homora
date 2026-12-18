import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { createDatabase } from '@homora/db';
import { passesIntegrityCheck } from './integrity.js';

let dir = '';
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'homora-integrity-'));
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

it('checks a database without holding the event loop', async () => {
  const path = join(dir, 'ok.sqlite');
  createDatabase(path).close();
  let turns = 0;
  const timer = setInterval(() => turns++, 1);
  try {
    const check = passesIntegrityCheck(path);
    expect(turns).toBe(0);
    await expect(check).resolves.toBe(true);
    expect(turns).toBeGreaterThan(0);
  } finally {
    clearInterval(timer);
  }
});

it('fails a file that is not a database', async () => {
  const path = join(dir, 'broken.sqlite');
  writeFileSync(path, 'this is not a database'.repeat(100));
  await expect(passesIntegrityCheck(path)).resolves.toBe(false);
});
