import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, expect, it } from 'vitest';
import { createDatabase } from '@homora/db';
import { createApp } from '../../app.js';
import { createTestSession } from '../../test-support/test-auth.js';

let dir = '';
afterEach(() => rmSync(dir, { recursive: true, force: true }));

async function setup() {
  dir = mkdtempSync(join(tmpdir(), 'homora-restore-routes-'));
  createDatabase(join(dir, 'backup.sqlite')).close();
  writeFileSync(join(dir, 'notes.txt'), 'not a backup');
  const database = createDatabase(':memory:');
  const { auth, cookie } = createTestSession();
  const app = createApp(database.db, 5173, auth, undefined, [], undefined, {
    databasePath: join(dir, 'homora.sqlite'),
  });
  const headers = { cookie, origin: 'http://localhost:5173' };
  return {
    app,
    headers,
    close: async () => {
      await app.close();
      database.close();
    },
  };
}

it('requires a session and lists only backup copies beside the live database', async () => {
  const { app, headers, close } = await setup();
  try {
    expect(
      (await app.inject({ method: 'GET', url: '/api/restore/rehearsal/backups' })).statusCode,
    ).toBe(401);
    const response = await app.inject({
      method: 'GET',
      url: '/api/restore/rehearsal/backups',
      headers,
    });
    expect(response.json().backups.map((item: { name: string }) => item.name)).toEqual([
      'backup.sqlite',
    ]);
  } finally {
    await close();
  }
});

it('rehearses a listed copy and refuses anything else, including paths', async () => {
  const { app, headers, close } = await setup();
  try {
    const ok = await app.inject({
      method: 'POST',
      url: '/api/restore/rehearsal',
      headers,
      payload: { name: 'backup.sqlite' },
    });
    expect(ok.statusCode).toBe(200);
    expect(ok.json().components.map((c: { id: string }) => c.id)).toContain('migrations');
    for (const name of [
      '../backup.sqlite',
      '/etc/passwd',
      'notes.txt',
      'homora.sqlite',
      'absent.sqlite',
    ]) {
      const response = await app.inject({
        method: 'POST',
        url: '/api/restore/rehearsal',
        headers,
        payload: { name },
      });
      expect(response.statusCode, name).toBe(404);
    }
    expect(
      (await app.inject({ method: 'POST', url: '/api/restore/rehearsal', headers, payload: {} }))
        .statusCode,
    ).toBe(400);
  } finally {
    await close();
  }
});

it('allows one rehearsal at a time and frees the slot afterwards', async () => {
  const { app, headers, close } = await setup();
  try {
    const run = () =>
      app.inject({
        method: 'POST',
        url: '/api/restore/rehearsal',
        headers,
        payload: { name: 'backup.sqlite' },
      });
    const codes = (await Promise.all([run(), run()]))
      .map((response) => response.statusCode)
      .sort((a, b) => a - b);
    expect(codes).toEqual([200, 409]);
    expect((await run()).statusCode).toBe(200);
  } finally {
    await close();
  }
});
