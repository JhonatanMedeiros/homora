import { afterAll, afterEach, describe, expect, it } from 'vitest';
import { createAppTestContext } from '../../test-support/app-test-context.js';

const context = await createAppTestContext();
const { app, cookie } = context;
afterAll(context.close);
afterEach(context.clean);
describe('Configuration transfer API', () => {
  it('exports, previews, and imports configuration without overwriting anything', async () => {
    const headers = { origin: 'http://localhost:5173', cookie };
    const post = (url: string, payload: unknown) =>
      app.inject({ method: 'POST', url, headers, payload: payload as object });
    await post('/api/services', {
      name: 'Jellyfin',
      url: 'http://localhost/Jellyfin',
      category: 'Mídia',
      icon: 'lucide:server',
      allowPrivate: true,
    });
    await post('/api/services', {
      name: 'Proxmox',
      url: 'http://localhost/Proxmox',
      category: 'Infra',
      icon: 'lucide:server',
      allowPrivate: true,
    });
    expect((await app.inject({ method: 'GET', url: '/api/config/export' })).statusCode).toBe(401);
    const exported = await app.inject({
      method: 'GET',
      url: '/api/config/export?format=yaml',
      headers: { cookie },
    });
    expect(exported.statusCode).toBe(200);
    expect(exported.headers['content-disposition']).toContain('homora-config.yaml');
    expect(exported.body).toContain('lucide:server');
    expect(exported.body).not.toContain('"id"');

    const preview = await post('/api/config/import/preview', { content: exported.body });
    expect(preview.json().plan.summary).toMatchObject({ newServices: 0, duplicates: 2 });
    const applied = await post('/api/config/import/apply', {
      content: exported.body,
      expectedVersion: preview.json().version,
    });
    expect(applied.statusCode).toBe(200);
    expect(applied.json().created).toBe(0);

    const fresh = `version: 1
groups:
  - name: Casa
    services:
      - { name: Pi-hole, url: "http://192.168.1.2/admin", allowPrivate: true }
      - { name: Quebrado, url: "nada" }
`;
    const plan = await post('/api/config/import/preview', { content: fresh });
    expect(plan.json().plan.summary).toMatchObject({ newGroups: 1, newServices: 1, errors: 1 });
    const stale = await post('/api/config/import/apply', {
      content: fresh,
      expectedVersion: plan.json().version - 1,
    });
    expect(stale.statusCode).toBe(409);
    const done = await post('/api/config/import/apply', {
      content: fresh,
      expectedVersion: plan.json().version,
    });
    expect(done.json().created).toBe(1);
    const list = (
      await app.inject({ method: 'GET', url: '/api/services', headers: { cookie } })
    ).json() as { name: string; category: string; allowPrivate: boolean }[];
    const imported = list.find((item) => item.name === 'Pi-hole');
    expect(imported).toMatchObject({ category: 'Casa', allowPrivate: false });
    expect(list.find((item) => item.name === 'Jellyfin')?.allowPrivate).toBe(true);
    const kept = await post('/api/config/import/apply', {
      content: fresh.replace('Pi-hole', 'Pi-hole 2').replace('/admin', '/outro'),
      keepPrivate: true,
    });
    expect(kept.json().created).toBe(1);
    expect(
      (
        (await app.inject({ method: 'GET', url: '/api/services', headers: { cookie } })).json() as {
          name: string;
          allowPrivate: boolean;
        }[]
      ).find((item) => item.name === 'Pi-hole 2')?.allowPrivate,
    ).toBe(true);
  });

  it('imports Homepage and Dashy files through the same reviewable preview', async () => {
    const headers = { origin: 'http://localhost:5173', cookie };
    const post = (url: string, payload: unknown) =>
      app.inject({ method: 'POST', url, headers, payload: payload as object });
    const homepage =
      '- Media:\n    - Jellyfin:\n        href: http://localhost:8096\n        icon: mdi-server\n';
    const dashy =
      'sections:\n  - name: Dev\n    items:\n      - { title: Gitea, url: "http://localhost:3000" }\n';
    const wrong = await post('/api/config/import/preview', { content: homepage });
    expect(wrong.json().plan.summary.errors).toBe(1);
    const plan = await post('/api/config/import/preview', {
      content: homepage,
      source: 'homepage',
    });
    expect(plan.json().plan.summary).toMatchObject({ newServices: 1, errors: 0 });
    const done = await post('/api/config/import/apply', {
      content: homepage,
      source: 'homepage',
      expectedVersion: plan.json().version,
    });
    expect(done.json().created).toBe(1);
    expect(
      (await post('/api/config/import/apply', { content: dashy, source: 'dashy' })).json().created,
    ).toBe(1);
    const list = (
      await app.inject({ method: 'GET', url: '/api/services', headers: { cookie } })
    ).json() as { name: string; category: string; icon: string; allowPrivate: boolean }[];
    expect(list.find((item) => item.name === 'Jellyfin')).toMatchObject({
      category: 'Media',
      icon: 'lucide:server',
      allowPrivate: false,
    });
    expect(list.find((item) => item.name === 'Gitea')?.category).toBe('Dev');
    expect(
      (await post('/api/config/import/preview', { content: homepage, source: 'outro' })).statusCode,
    ).toBe(400);
  });

  it('rejects import without allowed origin or with invalid body', async () => {
    expect(
      (
        await app.inject({
          method: 'POST',
          url: '/api/config/import/preview',
          headers: { cookie },
          payload: { content: 'x' },
        })
      ).statusCode,
    ).toBe(403);
    expect(
      (
        await app.inject({
          method: 'POST',
          url: '/api/config/import/apply',
          headers: { origin: 'http://localhost:5173', cookie },
          payload: { content: 'x', extra: true },
        })
      ).statusCode,
    ).toBe(400);
  });
});

it('previews alias conflicts and requires a fresh preview after a concurrent change', async () => {
  const headers = { origin: 'http://localhost:5173', cookie };
  const post = (url: string, payload: object) =>
    app.inject({ method: 'POST', url, headers, payload });
  const base = { category: 'Media', description: '' };
  await post('/api/services', {
    ...base,
    name: 'Existing',
    url: 'https://existing.test',
    alias: 'taken',
  });
  const content = JSON.stringify({
    version: 5,
    groups: [
      {
        name: 'Media',
        services: [
          {
            name: 'Conflict',
            url: 'https://conflict.test',
            alias: 'taken',
            links: [{ url: 'https://extra.test' }],
          },
          { name: 'Free', url: 'https://free.test', alias: 'free' },
        ],
      },
    ],
  });
  const preview = (await post('/api/config/import/preview', { content })).json();
  expect(preview.plan.issues).toContainEqual(expect.objectContaining({ code: 'alias-conflict' }));
  await post('/api/services', {
    ...base,
    name: 'Concurrent',
    url: 'https://concurrent.test',
    alias: 'free',
  });
  expect(
    (await post('/api/config/import/apply', { content, expectedVersion: preview.version }))
      .statusCode,
  ).toBe(409);
  const renewed = (await post('/api/config/import/preview', { content })).json();
  expect(
    renewed.plan.issues.filter((issue: { code: string }) => issue.code === 'alias-conflict'),
  ).toHaveLength(2);
  expect(
    (await post('/api/config/import/apply', { content, expectedVersion: renewed.version }))
      .statusCode,
  ).toBe(200);
  const list = (
    await app.inject({ method: 'GET', url: '/api/services', headers: { cookie } })
  ).json();
  expect(list.find((item: { name: string }) => item.name === 'Conflict')).toMatchObject({
    alias: null,
    links: [{ url: 'https://extra.test/' }],
  });
  expect(list.find((item: { name: string }) => item.name === 'Free')).toMatchObject({
    alias: null,
  });
});

/** A valid YAML document of about `chars` characters whose JSON form doubles in size. */
const heavy = (chars: number) => `version: 9\ngroups: []\n# ${'"\n# '.repeat(chars / 4)}\n`;
describe('Configuration transfer size', () => {
  const headers = { origin: 'http://localhost:5173', cookie };

  it('previews a file under the limit whose JSON request is larger than the file', async () => {
    const content = heavy(900_000);
    expect(content.length).toBeLessThan(1_000_000);
    const encoded = JSON.stringify({ content, source: 'homora' });
    expect(encoded.length).toBeGreaterThan(1_001_024);
    const response = await app.inject({
      method: 'POST',
      url: '/api/config/import/preview',
      headers: { ...headers, 'content-type': 'application/json' },
      payload: encoded,
    });
    expect(response.statusCode).toBe(200);
    expect(response.json().plan.issues).toEqual([]);
  });

  it('still rejects a file that really exceeds the limit', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/config/import/preview',
      headers,
      payload: { content: heavy(1_100_000) },
    });
    expect([400, 413]).toContain(response.statusCode);
  });

  it('tells before downloading whether the export can be imported again', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/api/config/export/size?format=json',
      headers: { cookie },
    });
    expect(response.json()).toMatchObject({ reimportable: true });
  });
});
