/** The history route: pages, the period filter, failures and who may ask. Synthetic values only. */
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createDatabase } from '@homora/db';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createApp } from '../../../app.js';
import * as network from '../../../core/network/network-request.js';
import { createVault } from '../../../core/vault.js';
import { createTestSession } from '../../../test-support/test-auth.js';

/** Inside every period the route can be asked for. */
const tested = Math.floor(Date.now() / 1000) * 1000 - 60_000;
let status = 200;
let asked: URL[] = [];
const body = {
  data: [
    {
      id: 7,
      status: 'completed',
      ping: 10,
      download: 1_000_000,
      upload: 500_000,
      data: { isp: 'Example ISP', interface: { externalIp: '203.0.113.7' } },
      created_at: new Date(tested).toISOString().slice(0, 19).replace('T', ' '),
    },
  ],
  meta: { current_page: 1, last_page: 2, total: 26 },
};

let dir: string;
let database: ReturnType<typeof createDatabase>;
let app: ReturnType<typeof createApp>;
let headers: Record<string, string>;
let id: number;

beforeEach(async () => {
  status = 200;
  asked = [];
  vi.spyOn(network, 'getAuthorizedResponse').mockImplementation(async (url) => {
    asked.push(new URL(url));
    return { status, body: JSON.stringify(body) };
  });
  dir = mkdtempSync(join(tmpdir(), 'homora-speedtest-'));
  const path = join(dir, 'db.sqlite');
  database = createDatabase(path);
  const { auth, cookie } = createTestSession();
  app = createApp(database.db, 5173, auth, createVault(path));
  headers = { origin: 'http://localhost:5173', cookie };
  const created = await app.inject({
    method: 'POST',
    url: '/api/connections',
    headers,
    payload: {
      type: 'speedtest-tracker',
      name: 'Synthetic speed',
      url: 'https://speed.example.test',
      secret: 'token-SYNTHETIC',
      allowPrivate: true,
    },
  });
  id = created.json<{ id: number }>().id;
});
afterEach(async () => {
  await app.close();
  database.close();
  rmSync(dir, { recursive: true, force: true });
  vi.restoreAllMocks();
});

const get = (query = '', target = id) =>
  app.inject({ method: 'GET', url: `/api/connections/${target}/speedtests${query}`, headers });

it('answers one page without the provider or the address', async () => {
  const response = await get('?page=2&days=7');
  expect(response.statusCode).toBe(200);
  expect(response.json()).toEqual({
    page: 2,
    lastPage: 2,
    total: 26,
    results: [
      {
        id: 7,
        status: 'completed',
        at: tested,
        downloadBps: 8_000_000,
        uploadBps: 4_000_000,
        pingMs: 10,
        jitterMs: null,
      },
    ],
  });
  expect(asked[0]!.searchParams.get('page[number]')).toBe('2');
  expect(asked[0]!.searchParams.get('filter[start_at]')).toMatch(/^\d{4}-\d{2}-\d{2} [\d:]{8}$/);
  expect(response.body).not.toMatch(/Example|203\.0|SYNTHETIC/);
});

it('answers a fixed error when the service refuses, and 404, 400 or 401 for bad asks', async () => {
  status = 403;
  const refused = await get();
  expect(refused.statusCode).toBe(502);
  expect(refused.json()).toMatchObject({ code: 'integration-query-failed' });
  expect((await get('', 999)).statusCode).toBe(404);
  expect((await get('?days=365')).statusCode).toBe(400);
  expect((await get('?page=0')).statusCode).toBe(400);
  expect((await get('?page=401')).statusCode).toBe(400);
  const anonymous = await app.inject({ method: 'GET', url: `/api/connections/${id}/speedtests` });
  expect(anonymous.statusCode).toBe(401);
  const uptime = await app.inject({
    method: 'POST',
    url: '/api/connections',
    headers,
    payload: {
      type: 'openwrt',
      name: 'Synthetic router',
      url: 'https://router.example.test',
      username: 'homora',
      secret: 'password-SYNTHETIC',
      allowPrivate: true,
    },
  });
  expect((await get('', uptime.json<{ id: number }>().id)).statusCode).toBe(400);
});
