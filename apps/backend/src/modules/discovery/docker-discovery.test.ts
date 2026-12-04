import http from 'node:http';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, expect, it } from 'vitest';
import { createDatabase } from '@homora/db';
import { createTestSession } from '../../test-support/test-auth.js';
import { createApp } from '../../app.js';
import {
  createDockerSource,
  parseDockerHost,
  type DockerContainer,
  type DockerSource,
  parseDocker,
} from './index.js';
import { InputError } from '../../core/http/errors.js';

const id = (n: number) => String(n).padStart(12, 'a');
const containers: DockerContainer[] = [
  {
    Id: `${id(1)}ffff`,
    Names: ['/jellyfin'],
    Labels: {
      'homora.url': 'http://192.168.1.10:8096',
      'homora.group': 'Media',
      'homora.icon': 'brand:jellyfin',
      'homora.description': 'Movies',
    },
  },
  {
    Id: id(2),
    Names: ['/sonarr'],
    Labels: {
      'homepage.href': 'http://192.168.1.10:8989',
      'homepage.name': 'Sonarr',
      'homepage.group': 'Media',
    },
  },
  { Id: id(3), Names: ['/db'], Labels: { 'com.docker.compose.project': 'x' } },
  { Id: id(4), Names: ['/ruim'], Labels: { 'homora.url': 'javascript:alert(1)' } },
  {
    Id: id(5),
    Names: ['/dupla'],
    Labels: {
      'homora.url': 'http://a.lan',
      'homepage.href': 'http://b.lan',
      'homora.name': 'Wins',
    },
  },
  { Id: 'not-an-id', Labels: { 'homora.url': 'http://x.lan' } },
];

it('parses Docker address strictly as local socket or proxy http, without credentials or path', () => {
  expect(parseDockerHost(undefined)).toBeNull();
  expect(parseDockerHost('  ')).toBeNull();
  expect(parseDockerHost('unix:///var/run/docker.sock')).toEqual({
    kind: 'unix',
    path: '/var/run/docker.sock',
  });
  expect(parseDockerHost('http://docker-proxy:2375')).toEqual({
    kind: 'tcp',
    host: 'docker-proxy',
    port: 2375,
  });
  for (const bad of [
    'https://docker-proxy:2376',
    'http://user:pw@proxy:2375',
    'http://proxy:2375/v1.4',
    'http://proxy:2375/?x=1',
    'unix://relativo.sock',
    'tcp://proxy:2375',
    'lixo',
  ])
    expect(() => parseDockerHost(bad), bad).toThrow('HOMORA_DOCKER_HOST');
});

it('transforms labels into suggestions, accepts homepage.*, and ignores unsafe URLs or missing URLs', () => {
  const { parsed, entries, scanned } = parseDocker(containers);
  expect(scanned).toBe(6);
  expect(parsed.document.groups.map((g) => [g.name, g.services.map((s) => s.name)])).toEqual([
    ['Media', ['jellyfin', 'Sonarr']],
    ['Docker', ['Wins']],
  ]);
  const jellyfin = parsed.document.groups[0].services[0];
  expect(jellyfin).toMatchObject({
    url: 'http://192.168.1.10:8096/',
    icon: 'brand:jellyfin',
    description: 'Movies',
    allowPrivate: false,
  });
  // homora.* takes precedence over homepage.* when both are present
  expect(parsed.document.groups[1].services[0].url).toBe('http://a.lan/');
  // Invalid URL becomes reported issue, never a card
  expect(parsed.issues.some((issue) => issue.path === 'containers[3]')).toBe(true);
  // entries accompanies cards in the exact same order
  expect(entries.map((e) => [e.id, e.container, e.group])).toEqual([
    [id(1), 'jellyfin', 'Media'],
    [id(2), 'sonarr', 'Media'],
    [id(5), 'dupla', 'Docker'],
  ]);
});

it('limits to the selected set of IDs', () => {
  const { parsed, entries } = parseDocker(containers, new Set([id(2)]));
  expect(entries.map((e) => e.id)).toEqual([id(2)]);
  expect(parsed.document.groups).toHaveLength(1);
  expect(parseDocker(containers, new Set()).parsed.document.groups).toHaveLength(0);
});

const sockets: http.Server[] = [];
afterEach(async () => {
  await Promise.all(
    sockets.splice(0).map(
      (s) =>
        new Promise<void>((resolve) => {
          s.close(() => resolve());
        }),
    ),
  );
});
function serve(handler: http.RequestListener, listen: string | number) {
  const server = http.createServer(handler);
  sockets.push(server);
  return new Promise<void>((resolve) => {
    server.listen(listen as never, '127.0.0.1', resolve);
  });
}

it('client performs single GET /containers/json over socket and TCP, rejecting invalid responses', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'homora-docker-'));
  try {
    const seen: string[] = [];
    const handler: http.RequestListener = (req, res) => {
      seen.push(`${req.method} ${req.url}`);
      if (req.url === '/containers/json') {
        res.setHeader('content-type', 'application/json');
        return res.end(JSON.stringify(containers));
      }
      res.statusCode = 403;
      res.end('forbidden');
    };
    const unixPath = join(dir, 'docker.sock');
    const unix = http.createServer(handler);
    sockets.push(unix);
    await new Promise<void>((resolve) => {
      unix.listen(unixPath, resolve);
    });
    expect(await createDockerSource({ kind: 'unix', path: unixPath }).list()).toHaveLength(6);

    await serve(handler, 0);
    const port = (sockets[1].address() as { port: number }).port;
    expect(await createDockerSource({ kind: 'tcp', host: '127.0.0.1', port }).list()).toHaveLength(
      6,
    );
    expect(seen).toEqual(['GET /containers/json', 'GET /containers/json']);

    // 403 from proxy, invalid JSON, object instead of array, and connection refused
    await serve((_req, res) => ((res.statusCode = 403), res.end()), 0);
    const denied = (sockets[2].address() as { port: number }).port;
    await expect(
      createDockerSource({ kind: 'tcp', host: '127.0.0.1', port: denied }).list(),
    ).rejects.toMatchObject({ code: 'docker-unavailable' });
    await serve((_req, res) => res.end('not json'), 0);
    const junk = (sockets[3].address() as { port: number }).port;
    await expect(
      createDockerSource({ kind: 'tcp', host: '127.0.0.1', port: junk }).list(),
    ).rejects.toMatchObject({ code: 'docker-invalid-response' });
    await serve((_req, res) => res.end('{"a":1}'), 0);
    const obj = (sockets[4].address() as { port: number }).port;
    await expect(
      createDockerSource({ kind: 'tcp', host: '127.0.0.1', port: obj }).list(),
    ).rejects.toMatchObject({ code: 'docker-invalid-response' });
    await expect(
      createDockerSource({ kind: 'tcp', host: '127.0.0.1', port: 1 }).list(),
    ).rejects.toBeInstanceOf(InputError);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

async function setup(source?: DockerSource) {
  const dir = mkdtempSync(join(tmpdir(), 'homora-discovery-'));
  const path = join(dir, 'db.sqlite');
  const db = createDatabase(path);
  const { auth, cookie } = await createTestSession();
  const headers = { origin: 'http://localhost:5173', cookie };
  const app = createApp(db.db, 5173, auth, undefined, [], source);
  const send = (method: 'GET' | 'POST', url: string, payload?: object) =>
    app.inject({ method, url, headers, payload });
  return {
    send,
    done: async () => {
      await app.close();
      db.close();
      rmSync(dir, { recursive: true, force: true });
    },
  };
}

it('without HOMORA_DOCKER_HOST discovery remains disabled and imports nothing', async () => {
  const { send, done } = await setup();
  try {
    expect((await send('GET', '/api/discovery')).json()).toEqual({ enabled: false });
    const response = await send('POST', '/api/discovery/import', { ids: [id(1)] });
    expect(response.statusCode).toBe(404);
    expect(response.json().code).toBe('discovery-disabled');
  } finally {
    await done();
  }
});

it('lists suggestions without persisting, imports only selected IDs, and never grants private network without opt-in', async () => {
  const { send, done } = await setup({ list: async () => containers });
  try {
    const found = (await send('GET', '/api/discovery')).json();
    expect(found).toMatchObject({ enabled: true, scanned: 6 });
    expect(found.entries).toHaveLength(3);
    expect(found.plan.summary).toMatchObject({ newServices: 3, newGroups: 2 });
    expect((await send('GET', '/api/services')).json()).toEqual([]);

    // Client sends only IDs; nonexistent or malformed ID does not create a card
    expect((await send('POST', '/api/discovery/import', { ids: ['xx'] })).statusCode).toBe(400);
    expect((await send('POST', '/api/discovery/import', { ids: [], extra: 1 })).statusCode).toBe(
      400,
    );
    const stale = await send('POST', '/api/discovery/import', {
      ids: [id(1)],
      expectedVersion: found.version + 5,
    });
    expect(stale.statusCode).toBe(409);

    const imported = await send('POST', '/api/discovery/import', {
      ids: [id(1), id(9)],
      expectedVersion: found.version,
    });
    expect(imported.json().created).toBe(1);
    const services = (await send('GET', '/api/services')).json();
    expect(services).toHaveLength(1);
    expect(services[0]).toMatchObject({ name: 'jellyfin', category: 'Media', allowPrivate: false });

    // Second import of the same container is a duplicate
    expect((await send('POST', '/api/discovery/import', { ids: [id(1)] })).json().created).toBe(0);

    // Explicit opt-in grants private network only to cards added in this operation
    await send('POST', '/api/discovery/import', { ids: [id(2)], keepPrivate: true });
    const all = (await send('GET', '/api/services')).json() as {
      name: string;
      allowPrivate: boolean;
    }[];
    expect(all.find((s) => s.name === 'Sonarr')?.allowPrivate).toBe(true);
    expect(all.find((s) => s.name === 'jellyfin')?.allowPrivate).toBe(false);
  } finally {
    await done();
  }
});

it('returns stable error when Docker daemon fails to respond', async () => {
  const { send, done } = await setup({
    list: async () => {
      throw new InputError('docker-unavailable');
    },
  });
  try {
    const response = await send('GET', '/api/discovery');
    expect(response.statusCode).toBe(502);
    expect(response.json().code).toBe('docker-unavailable');
    expect((await send('POST', '/api/discovery/import', { ids: [id(1)] })).statusCode).toBe(502);
  } finally {
    await done();
  }
});

it('lists skipped and rejected containers and flags addresses that a browser may not open', () => {
  const all: DockerContainer[] = [
    ...containers,
    { Id: id(6), Names: ['/local'], Labels: { 'homora.url': 'http://localhost:8080' } },
    { Id: id(7), Names: ['/web'], Labels: { 'homora.url': 'http://web:8080' } },
  ];
  const { entries, skipped, skippedTotal, rejected } = parseDocker(all);
  expect(skipped).toEqual([{ id: id(3), container: 'db' }]);
  expect(skippedTotal).toBe(1);
  expect(rejected).toEqual([{ id: id(4), container: 'ruim', code: expect.any(String) }]);
  expect(entries.find((e) => e.id === id(6))?.note).toBe('loopback');
  expect(entries.find((e) => e.id === id(7))?.note).toBe('internal-name');
  expect(entries.find((e) => e.id === id(1))?.note).toBeUndefined();
  // A selected review does not list informational containers
  expect(parseDocker(all, new Set([id(1)])).skipped).toEqual([]);
});

it('applies review edits through the same validation as labels', () => {
  const edits = new Map([
    [id(1), { name: 'Cinema', group: 'Home', url: 'http://192.168.1.10:9000' }],
    [id(2), { url: 'javascript:alert(1)' }],
  ]);
  const { parsed, entries, rejected } = parseDocker(containers, new Set([id(1), id(2)]), edits);
  expect(parsed.document.groups).toEqual([
    expect.objectContaining({
      name: 'Home',
      services: [expect.objectContaining({ name: 'Cinema', url: 'http://192.168.1.10:9000/' })],
    }),
  ]);
  expect(entries.map((e) => e.id)).toEqual([id(1)]);
  expect(rejected.map((r) => r.id)).toEqual([id(2)]);
  // An edit can supply an address for a container that has no label
  expect(
    parseDocker(containers, new Set([id(3)]), new Map([[id(3), { url: 'http://db.lan' }]])).entries,
  ).toHaveLength(1);
});

it('previews with edits without creating, reports each result, and rejects stale confirmations', async () => {
  const live = [...containers];
  const { send, done } = await setup({ list: async () => live });
  try {
    const found = (await send('GET', '/api/discovery')).json();
    expect(found.skipped).toEqual([{ id: id(3), container: 'db' }]);
    expect(found.rejected).toHaveLength(1);
    const body = {
      ids: [id(1), id(2), id(4), id(9)],
      overrides: { [id(1)]: { name: 'Cinema' }, [id(2)]: { url: 'ftp://nope' } },
      expectedVersion: found.version,
    };
    const preview = (
      await send('POST', '/api/discovery/import', { ...body, preview: true })
    ).json();
    expect(preview.results.map((r: { id: string; status: string }) => [r.id, r.status])).toEqual([
      [id(1), 'created'],
      [id(2), 'rejected'],
      [id(4), 'rejected'],
      [id(9), 'missing'],
    ]);
    expect(preview.plan.services[0].name).toBe('Cinema');
    expect((await send('GET', '/api/services')).json()).toEqual([]);

    // Labels changed after review: the reviewed data is not applied
    live[0] = {
      ...live[0],
      Labels: { ...(live[0].Labels as object), 'homora.url': 'http://changed.lan' },
    };
    const stale = await send('POST', '/api/discovery/import', {
      ...body,
      fingerprint: preview.fingerprint,
    });
    expect(stale.statusCode).toBe(409);
    expect(stale.json().code).toBe('discovery-stale');
    expect((await send('GET', '/api/services')).json()).toEqual([]);

    live[0] = containers[0];
    const applied = await send('POST', '/api/discovery/import', {
      ...body,
      fingerprint: preview.fingerprint,
    });
    expect(applied.json().created).toBe(1);
    expect(applied.json().results[0]).toMatchObject({ id: id(1), status: 'created' });
    expect((await send('GET', '/api/services')).json()[0].name).toBe('Cinema');
    // Importing again reports the duplicate instead of silently ignoring it
    const again = await send('POST', '/api/discovery/import', { ids: [id(1)] });
    expect(again.json().results[0].status).toBe('duplicate');
  } finally {
    await done();
  }
});
