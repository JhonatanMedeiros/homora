import { createDatabase, getSqliteHandle } from '@homora/db';
import { expect, it } from 'vitest';
import { createApp } from '../../../app.js';
import { createTestSession } from '../../../test-support/test-auth.js';
import type { DatabaseSync } from 'node:sqlite';

function expectRuleAudit(db: DatabaseSync) {
  expect(
    db
      .prepare(
        "SELECT action,detail FROM audit_events WHERE action LIKE 'alert-rule-%' ORDER BY id",
      )
      .all(),
  ).toEqual([
    { action: 'alert-rule-create', detail: '1' },
    { action: 'alert-rule-update', detail: '1' },
    { action: 'alert-rule-delete', detail: '1' },
  ]);
}

async function checkConcurrentWrites(
  app: ReturnType<typeof createApp>,
  headers: Record<string, string>,
  rule: object,
  expected: unknown,
) {
  const updated = await app.inject({
    method: 'PUT',
    url: '/api/alerts/rules/1',
    headers,
    payload: { value: { ...rule, priority: 20 }, expected },
  });
  expect(updated.statusCode).toBe(200);
  const stale = await app.inject({
    method: 'PUT',
    url: '/api/alerts/rules/1',
    headers,
    payload: { value: rule, expected },
  });
  expect(stale.statusCode).toBe(409);
  const staleDelete = await app.inject({
    method: 'DELETE',
    url: '/api/alerts/rules/1',
    headers,
    payload: { expected },
  });
  expect(staleDelete.statusCode).toBe(409);
  const deleted = await app.inject({
    method: 'DELETE',
    url: '/api/alerts/rules/1',
    headers,
    payload: { expected: updated.json() },
  });
  expect(deleted.statusCode).toBe(200);
}

async function checkSimulationFallback(
  app: ReturnType<typeof createApp>,
  headers: Record<string, string>,
  event: object,
) {
  const unauthorized = await app.inject({
    method: 'POST',
    url: '/api/alerts/rules/simulate',
    headers: { origin: headers.origin },
    payload: event,
  });
  expect(unauthorized.statusCode).toBe(401);
  const fallback = await app.inject({
    method: 'POST',
    url: '/api/alerts/rules/simulate',
    headers,
    payload: event,
  });
  expect(fallback.json()).toEqual({ ruleId: null, channelIds: [1], discarded: false });
}

it('protects routing rules and validates references and priorities', async () => {
  const database = createDatabase(':memory:');
  const db = getSqliteHandle(database.db);
  db.exec("INSERT INTO monitors(id,name) VALUES(1,'Probe')");
  const { auth, cookie } = await createTestSession();
  const app = createApp(database.db, 5173, auth);
  try {
    expect((await app.inject({ method: 'GET', url: '/api/alerts/rules' })).statusCode).toBe(401);
    const headers = { cookie, origin: 'http://localhost:5173' };
    const rule = {
      priority: 10,
      enabled: true,
      selector: { monitorIds: [1] },
      action: { kind: 'discard' },
    };
    const created = await app.inject({
      method: 'POST',
      url: '/api/alerts/rules',
      headers,
      payload: rule,
    });
    expect(created.statusCode).toBe(201);
    expect(created.json()).toEqual({ id: 1, ...rule });
    const duplicate = await app.inject({
      method: 'POST',
      url: '/api/alerts/rules',
      headers,
      payload: rule,
    });
    expect(duplicate.statusCode).toBe(400);
    const missing = await app.inject({
      method: 'PUT',
      url: '/api/alerts/rules/1',
      headers,
      payload: { value: { ...rule, selector: { monitorIds: [99] } }, expected: created.json() },
    });
    expect(missing.statusCode).toBe(400);
    const listed = await app.inject({ method: 'GET', url: '/api/alerts/rules', headers });
    expect(listed.json()).toEqual([{ id: 1, ...rule }]);
    await checkConcurrentWrites(app, headers, rule, created.json());
    expectRuleAudit(db);
  } finally {
    await app.close();
    database.close();
  }
});

it('requires a session for the sanitized delivery history', async () => {
  const database = createDatabase(':memory:');
  const { auth, cookie } = await createTestSession();
  const app = createApp(database.db, 5173, auth);
  try {
    expect((await app.inject({ method: 'GET', url: '/api/alerts/deliveries' })).statusCode).toBe(
      401,
    );
    const headers = { cookie, origin: 'http://localhost:5173' };
    const response = await app.inject({
      method: 'GET',
      url: '/api/alerts/deliveries?limit=1',
      headers,
    });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ items: [], nextBefore: null });
    expect(
      (await app.inject({ method: 'GET', url: '/api/alerts/deliveries/42/attempts', headers }))
        .statusCode,
    ).toBe(404);
    expect(
      (await app.inject({ method: 'GET', url: '/api/alerts/deliveries?limit=101', headers }))
        .statusCode,
    ).toBe(400);
  } finally {
    await app.close();
    database.close();
  }
});

it('simulates precedence without sending or recording an alert', async () => {
  const database = createDatabase(':memory:');
  const db = getSqliteHandle(database.db);
  db.exec(`INSERT INTO monitors(id,name) VALUES(1,'Probe');
    INSERT INTO notification_channels(id,name,type,secret,created_at,enabled) VALUES
      (1,'Enabled','webhook','sealed-placeholder','2026-01-01',1),
      (2,'Disabled','webhook','sealed-placeholder','2026-01-01',0);`);
  const { auth, cookie } = await createTestSession();
  const app = createApp(database.db, 5173, auth);
  const headers = { cookie, origin: 'http://localhost:5173' };
  const event = { monitorId: 1, groupId: null, eventType: 'down', severity: 'critical' };
  try {
    await checkSimulationFallback(app, headers, event);
    const created = await app.inject({
      method: 'POST',
      url: '/api/alerts/rules',
      headers,
      payload: {
        priority: 1,
        enabled: true,
        selector: { monitorIds: [1] },
        action: { kind: 'discard' },
      },
    });
    expect(created.statusCode).toBe(201);
    const match = await app.inject({
      method: 'POST',
      url: '/api/alerts/rules/simulate',
      headers,
      payload: event,
    });
    expect(match.json()).toEqual({ ruleId: 1, channelIds: [], discarded: true });
    const invalid = await app.inject({
      method: 'POST',
      url: '/api/alerts/rules/simulate',
      headers,
      payload: { ...event, monitorId: 999 },
    });
    expect(invalid.statusCode).toBe(400);
    expect(JSON.stringify(match.json())).not.toContain('sealed-placeholder');
  } finally {
    await app.close();
    database.close();
  }
});
