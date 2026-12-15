import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createDatabase, getSqliteHandle } from '@homora/db';
import Ajv2020 from 'ajv/dist/2020.js';
import { expect, it } from 'vitest';
import { createApp } from '../../../app.js';
import { createTestSession } from '../../../test-support/test-auth.js';

it('implements every documented operation and enforces token boundaries and paging', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'homora-rest-'));
  const db = createDatabase(join(dir, 'db.sqlite'));
  const sqlite = getSqliteHandle(db.db);
  const { auth, cookie } = createTestSession();
  const app = createApp(db.db, 5173, auth);
  const web = { cookie, origin: 'http://localhost:5173' };
  try {
    const issued = await app.inject({
      method: 'POST',
      url: '/api/agents',
      headers: web,
      payload: { name: 'reader', scopes: ['services:read', 'probes:read', 'incidents:read'] },
    });
    const { token, id } = issued.json();
    const bearer = { authorization: `Bearer ${token}` };
    const narrow = (
      await app.inject({
        method: 'POST',
        url: '/api/agents',
        headers: web,
        payload: { name: 'limited', scopes: ['services:read'] },
      })
    ).json().token;
    seed(sqlite);
    sqlite.prepare('UPDATE monitors SET connectivity_reference=1 WHERE id=2').run();
    const probes = (await app.inject({ url: '/api/v1/probes', headers: bearer })).json();
    expect(probes.probes).toEqual([
      expect.objectContaining({ id: 2, name: 'Probe', connectivityReference: true }),
    ]);
    expect(
      JSON.stringify((await app.inject({ url: '/api/v1/services', headers: bearer })).json()),
    ).not.toContain('connectivityReference');
    await checkContract(app, bearer);
    await checkBoundaries(app, bearer, cookie, narrow);
    const audit = sqlite
      .prepare("SELECT COUNT(*) AS n FROM audit_events WHERE action='rest-read'")
      .get() as { n: number };
    expect(audit.n).toBeGreaterThan(0);
    const actor = sqlite
      .prepare("SELECT actor FROM audit_events WHERE action='rest-read' LIMIT 1")
      .get() as { actor: string };
    expect(actor.actor).toBe(id);
    await app.inject({ method: 'POST', url: `/api/agents/${id}/revoke`, headers: web });
    expect((await app.inject({ url: '/api/v1/status', headers: bearer })).statusCode).toBe(401);
  } finally {
    await app.close();
    db.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

async function checkContract(app: ReturnType<typeof createApp>, bearer: { authorization: string }) {
  const document = (await app.inject('/api/v1/openapi.json')).json() as {
    paths: Record<
      string,
      Record<
        string,
        { responses: Record<string, { content: Record<string, { schema: { $ref?: string } }> }> }
      >
    >;
    components: { schemas: Record<string, unknown> };
  };
  const ajv = new Ajv2020({ strict: false });
  ajv.addSchema(document, 'spec');
  await Promise.all(
    Object.entries(document.paths).flatMap(([path, methods]) =>
      Object.entries(methods).map(async ([method, operation]) => {
        const url = `/api/v1${path.replace('{id}', '1')}`;
        const response = await app.inject({
          method: method.toUpperCase() as 'GET',
          url,
          headers: bearer,
        });
        expect(response.statusCode).toBe(200);
        const schema = operation.responses['200'].content['application/json'].schema;
        const validate = ajv.compile({
          ...schema,
          $defs: document.components.schemas,
          $ref: schema.$ref && `spec${schema.$ref}`,
        });
        expect(validate(response.json())).toBe(true);
        expect(response.body).not.toContain('secret-canary');
        expect(response.body).not.toContain('password');
      }),
    ),
  );
}

async function checkBoundaries(
  app: ReturnType<typeof createApp>,
  bearer: { authorization: string },
  cookie: string,
  narrow: string,
) {
  expect((await app.inject({ url: '/api/v1/services', headers: { cookie } })).statusCode).toBe(401);
  const denied = await app.inject({
    url: '/api/v1/probes',
    headers: { authorization: `Bearer ${narrow}` },
  });
  expect(denied.statusCode).toBe(403);
  expect(denied.json()).toEqual({ code: 'insufficient-scope' });
  expect((await app.inject({ method: 'POST', url: '/api/v1/services' })).statusCode).toBe(405);
  expect((await app.inject({ method: 'HEAD', url: '/api/v1/services' })).statusCode).toBe(405);
  const page = (await app.inject({ url: '/api/v1/incidents?limit=1', headers: bearer })).json();
  expect(page.incidents.map((i: { id: number }) => i.id)).toEqual([2]);
  expect(page.nextBefore).toBe(2);
  expect(
    (
      await app.inject({
        url: `/api/v1/incidents?limit=1&before=${page.nextBefore}`,
        headers: bearer,
      })
    ).json().incidents[0].id,
  ).toBe(1);
  expect(
    (await app.inject({ url: '/api/v1/incidents?open=true', headers: bearer }))
      .json()
      .incidents.map((i: { id: number }) => i.id),
  ).toEqual([2]);
}

function seed(sqlite: ReturnType<typeof getSqliteHandle>) {
  sqlite
    .prepare('INSERT INTO monitors(id,name,check_url) VALUES(?,?,?)')
    .run(1, 'Example', 'https://user:password@example.test/?key=secret-canary');
  sqlite
    .prepare('INSERT INTO services(id,url,category,description) VALUES(?,?,?,?)')
    .run(1, 'https://example.test/?token=secret-canary', 'Test', 'private');
  sqlite
    .prepare('INSERT INTO monitors(id,name,check_url) VALUES(?,?,?)')
    .run(2, 'Probe', 'https://example.test/?key=secret-canary');
  sqlite
    .prepare(
      'INSERT INTO service_incidents(id,service_id,started_at,ended_at,reason) VALUES(?,?,?,?,?)',
    )
    .run(1, 1, 1000, 2000, 'secret-canary');
  sqlite
    .prepare('INSERT INTO service_incidents(id,service_id,started_at,reason) VALUES(?,?,?,?)')
    .run(2, 1, 3000, 'secret-canary');
}

it('limits each token independently', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'homora-rest-limit-'));
  const db = createDatabase(join(dir, 'db.sqlite'));
  const { auth, cookie } = createTestSession();
  const app = createApp(db.db, 5173, auth);
  try {
    const issue = async (name: string) =>
      (
        await app.inject({
          method: 'POST',
          url: '/api/agents',
          headers: { cookie, origin: 'http://localhost:5173' },
          payload: { name, scopes: ['services:read'] },
        })
      ).json().token as string;
    const first = await issue('first');
    const second = await issue('second');
    const request = (token: string) =>
      app.inject({ url: '/api/v1/status', headers: { authorization: `Bearer ${token}` } });
    const results = await Promise.all(Array.from({ length: 121 }, () => request(first)));
    expect(results.filter((response) => response.statusCode === 200)).toHaveLength(120);
    expect(results.filter((response) => response.statusCode === 429)).toHaveLength(1);
    expect((await request(second)).statusCode).toBe(200);
  } finally {
    await app.close();
    db.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
