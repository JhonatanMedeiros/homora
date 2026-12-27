import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createDatabase, getSqliteHandle } from '@homora/db';
import { expect, it } from 'vitest';
import { createApp } from '../../app.js';
import { createVault } from '../../core/vault.js';
import { createTestSession } from '../../test-support/test-auth.js';

const headersFor = (cookie: string) => ({ cookie, origin: 'http://localhost:5173' });

function open(path: string) {
  const database = createDatabase(path);
  const { auth, cookie } = createTestSession();
  const app = createApp(database.db, 5173, auth, createVault(path));
  const req = (method: 'GET' | 'POST' | 'DELETE', url: string, payload?: object) =>
    app.inject({ method, url, headers: headersFor(cookie), payload });
  const close = async () => {
    await app.close();
    getSqliteHandle(database.db).close();
  };
  return { req, close };
}

const temporary = () => {
  const dir = mkdtempSync(join(tmpdir(), 'homora-network-'));
  return { path: join(dir, 'data.sqlite'), remove: () => rmSync(dir, { recursive: true }) };
};

it('reports only marked probes, by kind, without their addresses', async () => {
  const file = temporary();
  const { req, close } = open(file.path);
  for (const [name, address, connectivityReference] of [
    ['Router', 'http://192.168.77.1', true],
    ['Resolver', 'https://resolver.example.test', true],
    ['Unmarked', 'https://other.example.test', false],
  ] as const) {
    const created = await req('POST', '/api/probes', {
      name,
      address,
      checkType: 'http',
      allowPrivate: true,
      connectivityReference,
    });
    expect(created.statusCode, created.body).toBe(201);
  }
  const response = await req('GET', '/api/widget-sources/monitoring/connectivity');
  expect(response.statusCode, response.body).toBe(200);
  expect(response.json()).toMatchObject({
    total: 2,
    items: [
      { name: 'Resolver', kind: 'public', uptimePct: null, measuredChecks: 0 },
      { name: 'Router', kind: 'private', uptimePct: null, measuredChecks: 0 },
    ],
  });
  expect(response.body).not.toContain('192.168.77.1');
  expect(response.body).not.toContain('example.test');
  expect(
    (await req('GET', '/api/widget-sources/monitoring/connectivity?groups=1')).statusCode,
  ).toBe(400);
  await close();
  file.remove();
});

it('keeps both network widgets after a restart and asks before losing a connection', async () => {
  const file = temporary();
  const first = open(file.path);
  const connection = await first.req('POST', '/api/connections', {
    type: 'omada',
    name: 'Controller',
    url: 'https://omada.example.test',
    omadacId: 'cccccccccccccccccccccccccccccccc',
    siteId: 'aaaaaaaaaaaaaaaaaaaaaaaa',
    tokenId: 'client-id-SYNTHETIC',
    secret: 'client-secret-SYNTHETIC',
  });
  expect(connection.statusCode, connection.body).toBe(201);
  const connectionId = connection.json().id;
  const pageId = (await first.req('GET', '/api/pages')).json()[0].id;
  const add = (type: string, id: number | null) =>
    first.req('POST', '/api/page-widgets', {
      pageId,
      type,
      name: '',
      config: {},
      connectionId: id,
    });
  expect((await add('network-clients', null)).statusCode).toBe(400);
  const clients = (await add('network-clients', connectionId)).json();
  const references = (await add('network-connectivity', null)).json();
  await first.close();

  const { req, close } = open(file.path);
  const stored = async () =>
    (await req('GET', '/api/page-widgets'))
      .json()
      .map((widget: { type: string }) => widget.type)
      .filter((type: string) => type.startsWith('network-'))
      .sort();
  expect(await stored()).toEqual(['network-clients', 'network-connectivity']);
  expect((await req('DELETE', `/api/connections/${connectionId}`)).statusCode).toBe(409);
  expect((await req('DELETE', `/api/page-widgets/${clients.id}`)).statusCode).toBe(204);
  expect((await req('DELETE', `/api/connections/${connectionId}`)).statusCode).toBe(200);
  expect(await stored()).toEqual(['network-connectivity']);
  expect(references.connectionId).toBeNull();
  await close();
  file.remove();
});
