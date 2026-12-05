import { afterEach, describe, expect, it, vi } from 'vitest';
import http from 'node:http';
import { createDatabase, getSqliteHandle } from '@homora/db';
import { createApp } from '../../app.js';
import { createTestSession } from '../../test-support/test-auth.js';
import { createDockerPush, PUSH_FRESHNESS_MS } from './push.js';
import { createDockerSource, type DockerSource } from './local.js';
import { createDockerState, LOCAL_STATE_CACHE_MS } from './state.js';

const id = (n: number) => String(n).repeat(64);
const databases: ReturnType<typeof createDatabase>[] = [];
afterEach(() => {
  for (const opened of databases.splice(0)) opened.close();
});
function database() {
  const db = createDatabase(':memory:');
  databases.push(db);
  return { db, sqlite: getSqliteHandle(db.db) };
}
const source = (listAll: () => Promise<unknown[]>): DockerSource => ({
  list: async () => [],
  listAll,
});
const pendingContainers = () => {};
const payload = (name = 'app') => ({
  version: 1,
  truncated: false,
  incomplete: false,
  containers: [{ id: id(1), name, state: 'dead' }],
});

describe('local container state', () => {
  it('reads nothing until turned on, then caches successes and failures alike', async () => {
    const { sqlite } = database();
    let time = 1000;
    const listAll = vi
      .fn<() => Promise<unknown[]>>()
      .mockResolvedValueOnce([{ Id: id(1), Names: ['/a'], State: 'dead', Image: 'secret' }])
      .mockRejectedValueOnce(new Error('secret failure'))
      .mockResolvedValue([]);
    const state = createDockerState(sqlite, source(listAll), () => time);
    expect((await state.read('', 20)).source.status).toBe('disabled');
    expect(listAll).not.toHaveBeenCalled();
    expect(state.setLocal(true)).toBe(true);
    const [first, second] = await Promise.all([state.read('', 20), state.read('', 20)]);
    expect(first).toMatchObject({ source: { status: 'current', readAt: 1000 }, sources: [''] });
    expect(first.counts?.total).toBe(1);
    expect(second.attention).toEqual(first.attention);
    expect(listAll).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(first)).not.toContain('secret');
    time += LOCAL_STATE_CACHE_MS;
    for (let n = 0; n < 2; n += 1) {
      const failed = await state.read('', 20);
      expect(failed).toMatchObject({
        source: { status: 'unavailable', readAt: null },
        counts: null,
        inactive: { total: 0 },
      });
      expect(JSON.stringify(failed)).not.toContain('secret');
    }
    expect(listAll).toHaveBeenCalledTimes(2);
    time += LOCAL_STATE_CACHE_MS;
    expect((await state.read('', 20)).counts?.total).toBe(0);
  });

  it('serves nothing read before the source was turned off', async () => {
    const { sqlite } = database();
    let answer: (value: unknown[]) => void = pendingContainers;
    const listAll = vi
      .fn<() => Promise<unknown[]>>()
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            answer = resolve;
          }),
      )
      .mockResolvedValue([]);
    const state = createDockerState(sqlite, source(listAll));
    state.setLocal(true);
    const reading = state.read('', 20);
    state.setLocal(false);
    answer([{ Id: id(1), State: 'dead' }]);
    expect(await reading).toMatchObject({
      source: { status: 'disabled' },
      attention: { total: 0 },
    });
    state.setLocal(true);
    expect((await state.read('', 20)).counts?.total).toBe(0);
    expect(listAll).toHaveBeenCalledTimes(2);
  });

  it('cannot be turned on without Docker access', async () => {
    const { sqlite } = database();
    const state = createDockerState(sqlite);
    expect(state.setLocal(true)).toBe(false);
    expect(state.settings().local).toEqual({ configured: false, enabled: false });
    expect((await state.read('', 20)).source.status).toBe('disabled');
  });

  it('asks Docker for every container and keeps discovery on running ones', async () => {
    const paths: string[] = [];
    const server = http.createServer((request, response) => {
      paths.push(`${request.method} ${request.url}`);
      response.end(JSON.stringify(Array.from({ length: 1001 }, () => ({}))));
    });
    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', resolve);
    });
    try {
      const { port } = server.address() as { port: number };
      const docker = createDockerSource({ kind: 'tcp', host: '127.0.0.1', port });
      expect(await docker.list()).toHaveLength(1000);
      expect(await docker.listAll()).toHaveLength(1001);
      expect(paths).toEqual(['GET /containers/json', 'GET /containers/json?all=true']);
    } finally {
      await new Promise((resolve) => {
        server.close(resolve);
      });
    }
  });
});

describe('remote container state', () => {
  it('needs the opt-in, follows freshness and discards data with the source lifecycle', async () => {
    const { sqlite } = database();
    let time = Date.now();
    const push = createDockerPush(sqlite);
    const state = createDockerState(sqlite, undefined, () => time);
    const remote = push.create('NAS')!;
    const rows = () =>
      sqlite.prepare('SELECT source_id,payload FROM docker_push_state').all() as {
        payload: string | null;
      }[];
    const status = async () => (await state.read('NAS', 20)).source.status;

    expect(state.ingest(remote.token, payload())).toBe('disabled');
    expect(rows()).toEqual([]);
    expect(await status()).toBe('disabled');
    expect(state.setRemote(remote.id, true)).toBe(true);
    expect(await status()).toBe('never-received');
    expect(state.ingest('f'.repeat(64), payload())).toBe('unauthorized');
    const item = payload().containers[0]!;
    for (const bad of [
      { ...payload(), version: 2 },
      { ...payload(), extra: 'secret' },
      { ...payload(), containers: [{ ...item, image: 'secret' }] },
      { ...payload(), containers: [item, item] },
      { ...payload(), containers: [{ ...item, state: 'running' }] },
      { ...payload(), containers: [{ ...item, health: 'healthy' }] },
      { ...payload(), containers: [{ ...item, name: 'a'.repeat(129) }] },
    ])
      expect(state.ingest(remote.token, bad)).toBe('invalid');
    expect(rows()[0]?.payload).toBeNull();
    expect(state.ingest(remote.token, payload())).toBe('ok');
    expect(await state.read('NAS', 20)).toMatchObject({
      source: { status: 'current', readAt: time },
      sources: ['NAS'],
      counts: { total: 1 },
    });
    time += PUSH_FRESHNESS_MS + 1;
    expect(await state.read('NAS', 20)).toMatchObject({
      source: { status: 'stale' },
      counts: null,
      attention: { total: 1 },
    });
    // Turning it off deletes what was stored; enabling again does not bring it back.
    state.setRemote(remote.id, false);
    expect(rows()).toEqual([]);
    state.setRemote(remote.id, true);
    expect(await status()).toBe('never-received');
    state.ingest(remote.token, payload());
    const rotated = push.rotate(remote.id)!;
    expect(await status()).toBe('never-received');
    expect(state.ingest(remote.token, payload())).toBe('unauthorized');
    expect(state.ingest(rotated, payload())).toBe('ok');
    push.revoke(remote.id);
    expect(rows()).toEqual([]);
    expect(await status()).toBe('missing');
    expect(state.setRemote(remote.id, true)).toBe(false);
    push.remove(remote.id);
    const other = push.create('Other')!;
    state.setRemote(other.id, true);
    push.remove(other.id);
    expect(rows()).toEqual([]);
  });
});

it('protects settings and the source route, ingests from agents only and audits no names', async () => {
  const { db, sqlite } = database();
  const { auth, cookie } = await createTestSession();
  const app = createApp(
    db.db,
    5173,
    auth,
    undefined,
    [],
    source(async () => [{ Id: id(2), Names: ['/private-name'], State: 'dead' }]),
  );
  const headers = { origin: 'http://localhost:5173', cookie };
  const send = (method: 'GET' | 'POST' | 'PUT', url: string, body?: object) =>
    app.inject({ method, url, headers, payload: body });
  const url = '/api/widget-sources/homora%3Adocker-containers';
  try {
    await Promise.all(
      (
        [
          ['GET', url],
          ['GET', '/api/discovery/state'],
          ['PUT', '/api/discovery/state'],
        ] as const
      ).map(async ([method, path]) => {
        expect(
          (
            await app.inject({
              method,
              url: path,
              headers: { origin: headers.origin },
              payload: method === 'PUT' ? { enabled: true } : undefined,
            })
          ).statusCode,
        ).toBe(401);
      }),
    );
    expect((await send('GET', url)).json().source.status).toBe('disabled');
    expect((await send('PUT', '/api/discovery/state', { enabled: 'yes' })).statusCode).toBe(400);
    expect((await send('PUT', '/api/discovery/state', { enabled: true })).statusCode).toBe(204);
    expect((await send('GET', `${url}?limit=1`)).json().attention.items[0].name).toBe(
      'private-name',
    );
    await Promise.all(
      ['?limit=0', '?limit=51', '?other=1'].map(async (query) => {
        expect((await send('GET', url + query)).statusCode).toBe(400);
      }),
    );

    const remote = (await send('POST', '/api/discovery/sources', { name: 'NAS' })).json();
    const post = (extra: Record<string, string> = {}, body: object = payload()) =>
      app.inject({
        method: 'POST',
        url: '/docker-push/state',
        headers: { authorization: `Bearer ${remote.token}`, ...extra },
        payload: body,
      });
    const disabled = await post();
    expect(disabled.statusCode).toBe(403);
    expect(disabled.json().code).toBe('docker-state-disabled');
    expect(
      (await send('PUT', `/api/discovery/sources/${remote.id}/state`, { enabled: true }))
        .statusCode,
    ).toBe(204);
    expect((await post({ origin: headers.origin })).statusCode).toBe(403);
    expect((await post({ authorization: 'Bearer bad' })).statusCode).toBe(401);
    expect((await post({}, { containers: [] })).statusCode).toBe(400);
    expect((await post({}, { big: 'a'.repeat(513 * 1024) })).statusCode).toBe(413);
    expect((await post()).statusCode).toBe(204);
    expect((await send('GET', `${url}?source=NAS`)).json().source.status).toBe('current');
    const audit = sqlite
      .prepare("SELECT action,detail FROM audit_events WHERE action LIKE 'docker-state-%'")
      .all();
    expect(audit.map((event) => Object.assign({}, event))).toEqual([
      { action: 'docker-state-enable', detail: 'local' },
      { action: 'docker-state-enable', detail: remote.id },
    ]);
    // Existing discovery answers and card exports carry none of it.
    await Promise.all(
      ['/api/discovery/sources', '/api/config/export'].map(async (path) => {
        expect((await send('GET', path)).body).not.toContain('private-name');
      }),
    );
  } finally {
    await app.close();
  }
});
