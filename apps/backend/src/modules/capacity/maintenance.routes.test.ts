import type { DatabaseSync } from 'node:sqlite';
import { expect, it } from 'vitest';
import { createDatabase, getSqliteHandle } from '@homora/db';
import { createApp } from '../../app.js';
import { createTestSession } from '../../test-support/test-auth.js';

type App = ReturnType<typeof createApp>;
type Headers = { origin: string; cookie: string };
async function createSeries(app: App, headers: Headers) {
  const source = (
    await app.inject({
      method: 'POST',
      url: '/api/discovery/sources',
      headers,
      payload: { name: 'Synthetic agent' },
    })
  ).json<{ id: string }>();
  const created = await app.inject({
    method: 'POST',
    url: '/api/capacity/series',
    headers,
    payload: {
      sourceKind: 'agent',
      sourceId: source.id,
      resourceKey: 'host',
      resourceName: 'Memory',
      metric: 'memory',
      intervalMs: 60_000,
    },
  });
  expect(created.statusCode).toBe(201);
  const { id } = created.json<{ id: string }>();
  return id;
}
async function checkBinding(app: App, headers: Headers, id: string, url: string) {
  expect(
    (
      await app.inject({
        method: 'PUT',
        url,
        headers: { origin: headers.origin },
        payload: { serviceId: 5 },
      })
    ).statusCode,
  ).toBe(401);
  expect(
    (await app.inject({ method: 'PUT', url, headers, payload: { serviceId: 999 } })).statusCode,
  ).toBe(404);
  expect(
    (await app.inject({ method: 'PUT', url, headers, payload: { serviceId: 5 } })).statusCode,
  ).toBe(204);
  const list = (await app.inject({ method: 'GET', url: '/api/capacity/series', headers })).json();
  expect(list.series[0]).toMatchObject({
    maintenanceServiceId: 5,
    maintenanceStatus: 'inactive',
  });
}
async function checkEvents(app: App, headers: Headers, sqlite: DatabaseSync, id: string) {
  expect(
    (await app.inject({ method: 'GET', url: `/api/capacity/series/${id}/maintenance-events` }))
      .statusCode,
  ).toBe(401);
  sqlite
    .prepare(`INSERT INTO capacity_maintenance_events
      (id,series_id,window_id,observed_at,previous_severity,severity,value)
      VALUES('event',?,1,120000,'normal','critical',95)`)
    .run(id);
  expect(
    (
      await app.inject({
        method: 'GET',
        url: `/api/capacity/series/${id}/maintenance-events`,
        headers,
      })
    ).json(),
  ).toEqual({
    events: [
      {
        id: 'event',
        observedAt: 120_000,
        previousSeverity: 'normal',
        severity: 'critical',
        value: 95,
      },
    ],
  });
}
async function checkUnbind(app: App, headers: Headers, sqlite: DatabaseSync, url: string) {
  expect(
    (await app.inject({ method: 'PUT', url, headers, payload: { serviceId: null } })).statusCode,
  ).toBe(204);
  expect(
    sqlite
      .prepare("SELECT count(*) AS n FROM audit_events WHERE action='capacity-maintenance-bind'")
      .get(),
  ).toEqual({ n: 2 });
}

it('requires a session and records an explicit maintenance binding and removal', async () => {
  const database = createDatabase(':memory:');
  const { auth, cookie } = await createTestSession();
  const app = createApp(database.db, 5173, auth);
  try {
    const headers = { origin: 'http://localhost:5173', cookie };
    const sqlite = getSqliteHandle(database.db);
    sqlite.exec("INSERT INTO monitors(id,name) VALUES(5,'Synthetic monitor')");
    const id = await createSeries(app, headers);
    const url = `/api/capacity/series/${id}/maintenance`;
    await checkBinding(app, headers, id, url);
    await checkEvents(app, headers, sqlite, id);
    await checkUnbind(app, headers, sqlite, url);
    expect(id).toBeTruthy();
  } finally {
    await app.close();
    database.close();
  }
});
