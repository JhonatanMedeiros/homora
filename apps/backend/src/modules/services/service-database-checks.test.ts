import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { LightMyRequestResponse } from 'fastify';
import { expect, it } from 'vitest';
import { createDatabase } from '@homora/db';
import { createTestSession } from '../../test-support/test-auth.js';
import { createApp } from '../../app.js';
import { parseTransfer } from './transfer/index.js';

type Send = (
  method: 'GET' | 'POST' | 'PUT',
  url: string,
  payload?: object,
) => Promise<LightMyRequestResponse>;

/** Runs `work` against an app with a fresh database and a signed-in session. */
async function withApp(work: (send: Send) => Promise<void>) {
  const dir = mkdtempSync(join(tmpdir(), 'homora-database-check-'));
  const db = createDatabase(join(dir, 'db.sqlite'));
  const { auth, cookie } = await createTestSession();
  const headers = { origin: 'http://localhost:5173', cookie };
  const app = createApp(db.db, 5173, auth);
  try {
    await work((method, url, payload) => app.inject({ method, url, headers, payload }));
  } finally {
    await app.close();
    db.close();
    rmSync(dir, { recursive: true, force: true });
  }
}

const base = { name: 'Postgres', url: 'http://pgadmin.lan', category: 'Data', description: '' };

it('refuses a database check without an address of its own scheme', () =>
  withApp(async (send) => {
    const refused = await Promise.all(
      [
        { checkType: 'postgres' },
        { checkType: 'postgres', checkUrl: 'http://db.lan:5432' },
        { checkType: 'mysql', checkUrl: 'postgres://db.lan' },
        { checkType: 'tcp', checkUrl: 'postgres://db.lan' },
        { checkType: 'postgres', checkUrl: 'postgres://admin:secret@db.lan' },
        { checkType: 'postgres', checkUrl: 'postgres://db.lan/app' },
      ].map((payload) => send('POST', '/api/services', { ...base, ...payload })),
    );
    expect(refused.map((response) => response.statusCode)).toEqual([400, 400, 400, 400, 400, 400]);
  }));

it('checks a partial update against the stored pair and keeps the check through export', () =>
  withApp(async (send) => {
    const created = await send('POST', '/api/services', {
      ...base,
      allowPrivate: true,
      checkType: 'postgres',
      checkUrl: 'postgres://DB.lan:5433/',
    });
    expect(created.statusCode).toBe(201);
    const { id } = created.json();
    expect(created.json()).toMatchObject({
      checkType: 'postgres',
      checkUrl: 'postgres://db.lan:5433',
    });
    const update = (patch: object) => send('PUT', `/api/services/${id}`, { ...base, ...patch });
    expect((await update({ checkType: 'http' })).statusCode).toBe(400);
    expect((await update({ checkUrl: 'redis://db.lan' })).statusCode).toBe(400);
    expect((await update({ checkType: 'http', checkUrl: null })).json()).toMatchObject({
      checkType: 'http',
      checkUrl: null,
    });
    expect(
      (await update({ checkType: 'redis', checkUrl: 'redis://cache.lan' })).json(),
    ).toMatchObject({ checkType: 'redis', checkUrl: 'redis://cache.lan' });
    const content = (await send('GET', '/api/config/export?format=yaml')).body;
    const parsed = parseTransfer(content);
    expect(parsed.document.groups[0].services[0]).toMatchObject({
      checkType: 'redis',
      checkUrl: 'redis://cache.lan',
    });
    expect(parsed.issues).toEqual([]);
  }));

it('imports a database check without a matching address as the default HTTP check', () => {
  const parsed = parseTransfer(
    [
      'version: 5',
      'groups:',
      '  - name: Data',
      '    services:',
      '      - { name: A, url: "http://a.lan", check: postgres }',
      '      - { name: B, url: "http://b.lan", check: mysql, checkUrl: "http://b.lan:3306" }',
      '      - { name: C, url: "http://c.lan", check: http, checkUrl: "redis://c.lan" }',
      '      - { name: D, url: "http://d.lan", check: redis, checkUrl: "redis://d.lan:6380" }',
    ].join('\n'),
  );
  const [a, b, c, d] = parsed.document.groups[0].services;
  expect(a).not.toHaveProperty('checkType');
  expect(b).toMatchObject({ checkUrl: 'http://b.lan:3306' });
  expect(b).not.toHaveProperty('checkType');
  expect(c).not.toHaveProperty('checkUrl');
  expect(d).toMatchObject({ checkType: 'redis', checkUrl: 'redis://d.lan:6380' });
  expect(parsed.issues.filter((issue) => issue.code === 'check-ignored')).toHaveLength(3);
});
