import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, expect, it } from 'vitest';
import { createDatabase } from '@homora/db';
import { runRehearsalCommand } from './rehearsal-command.js';

let dir = '';
afterEach(() => rmSync(dir, { recursive: true, force: true }));

function run(args: string[]) {
  const lines: string[] = [];
  return runRehearsalCommand(args, (line) => lines.push(line)).then((code) => ({
    code,
    text: lines.join('\n'),
  }));
}

it('explains usage, and exits 1 naming the missing component', async () => {
  expect((await run([])).code).toBe(2);
  dir = mkdtempSync(join(tmpdir(), 'homora-rehearsal-cmd-'));
  const missing = await run([join(dir, 'absent.sqlite')]);
  expect(missing.code).toBe(1);
  expect(missing.text).toMatch(/NOT READY/);
  expect(missing.text).toMatch(/file\s+missing/);
});

it('exits 0 for a copy that can be restored and says nothing was changed', async () => {
  dir = mkdtempSync(join(tmpdir(), 'homora-rehearsal-cmd-'));
  const path = join(dir, 'ok.sqlite');
  createDatabase(path).close();
  const result = await run([path]);
  expect(result.code).toBe(0);
  expect(result.text).toMatch(/READY/);
  expect(result.text).toMatch(/Nothing was started, sent or changed/);
});
