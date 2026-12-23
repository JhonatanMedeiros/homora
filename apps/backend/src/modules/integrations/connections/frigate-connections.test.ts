import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, expect, it, vi } from 'vitest';
import { createDatabase } from '@homora/db';
import { createVault } from '../../../core/vault.js';
import { createIntegrationConnections } from './integration-connections.js';
import * as network from '../../../core/network/network-request.js';

afterEach(() => vi.restoreAllMocks());
it('takes the token from the login cookie, sends it as Bearer and reuses the session', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'homora-frigate-'));
  const path = join(dir, 'db.sqlite');
  const database = createDatabase(path);
  const connections = createIntegrationConnections(database.db, createVault(path));
  const send = vi
    .spyOn(network, 'getAuthorizedResponse')
    .mockImplementation(async (url, _policy, options) => {
      const { pathname } = new URL(url);
      if (pathname === '/api/login')
        return {
          status: 200,
          body: '',
          cookie: { value: `jwt.${options?.captureCookie}`, lifetimeSeconds: 300 },
        };
      if (pathname === '/api/events') return { status: 200, body: '[]' };
      return { status: 200, body: '{"cameras":{"front":{"enabled":true,"camera_fps":5}}}' };
    });
  const logins = () => send.mock.calls.filter(([url]) => String(url).endsWith('/api/login'));
  try {
    const row = await connections.createConnection({
      type: 'frigate',
      name: 'NVR',
      url: 'https://frigate.example.test',
      username: 'viewer',
      secret: 'frigate-password',
      allowPrivate: true,
    });
    expect(JSON.stringify(row)).not.toContain('frigate-password');
    const read = await connections.connectionData(row.id);
    expect(read?.data).toMatchObject({ counts: { online: 1 }, events: { total: 0 } });
    expect(JSON.stringify(read)).not.toContain('jwt.');
    await connections.connectionData(row.id, true);
    expect(logins()).toHaveLength(1);
    expect(logins()[0]?.[2]?.jsonBody).toBe(
      JSON.stringify({ user: 'viewer', password: 'frigate-password' }),
    );
    expect(send.mock.calls.at(-1)?.[2]?.headers).toEqual({
      authorization: 'Bearer jwt.frigate_token',
    });
    await connections.updateConnection(row.id, { cookieName: 'renamed_token' });
    await connections.connectionData(row.id, true);
    expect(send.mock.calls.at(-1)?.[2]?.headers).toEqual({
      authorization: 'Bearer jwt.renamed_token',
    });
  } finally {
    database.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
