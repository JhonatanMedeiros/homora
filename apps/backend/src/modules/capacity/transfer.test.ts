import { expect, it } from 'vitest';
import { createDatabase } from '@homora/db';
import { createApp } from '../../app.js';
import { createTestSession } from '../../test-support/test-auth.js';

function sender(app: ReturnType<typeof createApp>, headers: { origin: string; cookie: string }) {
  return (method: 'GET' | 'POST' | 'PUT' | 'DELETE', url: string, payload?: object) =>
    app.inject({ method, url, headers, payload });
}
type Send = ReturnType<typeof sender>;
async function createExport(send: Send) {
  const source = (await send('POST', '/api/discovery/sources', { name: 'Branch' })).json<{
    id: string;
    token: string;
  }>();
  const created = (
    await send('POST', '/api/capacity/series', {
      sourceKind: 'agent',
      sourceId: source.id,
      resourceKey: 'host',
      resourceName: 'Memory',
      metric: 'memory',
      intervalMs: 60_000,
    })
  ).json<{ id: string }>();
  const policy = {
    attention: 80,
    critical: 90,
    attentionRecovery: 75,
    criticalRecovery: 85,
    enterMs: 120_000,
    recoverMs: 120_000,
    intervalMs: 60_000,
  };
  expect((await send('PUT', `/api/capacity/series/${created.id}/rule`, policy)).statusCode).toBe(
    200,
  );
  const exported = await send('GET', '/api/config/export?format=json');
  expect(exported.statusCode).toBe(200);
  expect(exported.body).not.toContain(source.token);
  expect(exported.body).not.toContain(source.id);
  expect(JSON.parse(exported.body).capacity).toEqual([
    {
      source: { kind: 'agent', name: 'Branch' },
      resourceKey: 'host',
      resourceName: 'Memory',
      metric: 'memory',
      intervalMs: 60_000,
      policy,
    },
  ]);
  return { sourceId: source.id, createdId: created.id, body: exported.body, policy };
}
type Snapshot = Awaited<ReturnType<typeof createExport>>;
async function restoreExport(send: Send, snapshot: Snapshot) {
  expect((await send('DELETE', `/api/capacity/series/${snapshot.createdId}`)).statusCode).toBe(204);
  const preview = await send('POST', '/api/config/import/preview', { content: snapshot.body });
  expect(preview.json().plan.issues).toContainEqual(
    expect.objectContaining({ code: 'capacity-review' }),
  );
  expect(
    (
      await send('POST', '/api/config/import/apply', {
        content: snapshot.body,
        expectedVersion: preview.json().version,
      })
    ).statusCode,
  ).toBe(200);
  const drafts = (await send('GET', '/api/capacity/imports')).json().drafts;
  expect(drafts).toHaveLength(1);
  expect((await send('GET', '/api/capacity/series')).json().series).toEqual([]);
  const bound = await send('POST', `/api/capacity/imports/${drafts[0].id}/bind`, {
    sourceId: snapshot.sourceId,
  });
  expect(bound.statusCode).toBe(201);
  const rows = (await send('GET', '/api/capacity/series')).json().series;
  expect(rows).toHaveLength(1);
  expect(rows[0]).toMatchObject({ policy: snapshot.policy, ruleEnabled: false, severity: null });
  expect((await send('GET', '/api/capacity/imports')).json().drafts).toEqual([]);
}
async function inspectDuplicatesAndInvalid(send: Send, body: string) {
  const again = await send('POST', '/api/config/import/apply', { content: body });
  expect(again.statusCode).toBe(200);
  const duplicate = await send('POST', '/api/config/import/preview', { content: body });
  expect(duplicate.json().plan.issues).toContainEqual(
    expect.objectContaining({ code: 'capacity-duplicate' }),
  );
  const malformed = JSON.parse(body);
  malformed.capacity[0].source.secret = 'should-never-be-imported';
  const rejected = await send('POST', '/api/config/import/preview', {
    content: JSON.stringify(malformed),
  });
  expect(rejected.json().plan.issues).toContainEqual(
    expect.objectContaining({ code: 'capacity-invalid' }),
  );
}

it('exports no credentials or history and imports settings as disabled drafts for explicit mapping', async () => {
  const database = createDatabase(':memory:');
  const { auth, cookie } = await createTestSession();
  const app = createApp(database.db, 5173, auth);
  const headers = { origin: 'http://localhost:5173', cookie };
  const send = sender(app, headers);
  try {
    const snapshot = await createExport(send);
    expect(JSON.parse(snapshot.body).capacity).toHaveLength(1);
    await restoreExport(send, snapshot);
    await inspectDuplicatesAndInvalid(send, snapshot.body);
  } finally {
    await app.close();
    database.close();
  }
});
