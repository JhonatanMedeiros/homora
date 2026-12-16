import { createDatabase, getSqliteHandle } from '@homora/db';
import { expect, it } from 'vitest';
import { createApp } from '../../../app.js';
import { createTestSession } from '../../../test-support/test-auth.js';

async function checkSilence(app: ReturnType<typeof createApp>, headers: Record<string, string>) {
  const created = await app.inject({
    method: 'POST',
    url: '/api/alerts/silences',
    headers,
    payload: {
      selector: { monitorIds: [1] },
      reason: 'Maintenance coordination',
      durationMs: 60_000,
    },
  });
  expect(created.statusCode).toBe(201);
  const id = created.json().id;
  const listed = await app.inject({ method: 'GET', url: '/api/alerts/silences', headers });
  expect(listed.json()).toMatchObject([{ id, reason: 'Maintenance coordination' }]);
  const history = await app.inject({
    method: 'GET',
    url: '/api/alerts/silences/history?limit=1',
    headers,
  });
  expect(history.json()).toMatchObject({
    items: [{ id, reason: 'Maintenance coordination' }],
    nextBefore: null,
  });
  expect(
    (await app.inject({ method: 'POST', url: `/api/alerts/silences/${id}/cancel`, headers }))
      .statusCode,
  ).toBe(200);
}

async function checkAcknowledgedList(
  app: ReturnType<typeof createApp>,
  headers: Record<string, string>,
) {
  const response = await app.inject({
    method: 'GET',
    url: '/api/alerts/incidents?state=acknowledged&limit=20',
    headers,
  });
  expect(response.json()).toMatchObject({
    items: [{ id: 1, endedAt: null, acknowledgement: { incidentId: 1 } }],
  });
}

it('requires a session and audits acknowledgement and silence changes', async () => {
  const database = createDatabase(':memory:');
  const db = getSqliteHandle(database.db);
  db.exec(
    "INSERT INTO monitors(id,name) VALUES(1,'Probe'); INSERT INTO service_incidents(id,service_id,started_at,reason) VALUES(1,1,100,'no-response')",
  );
  const { auth, cookie } = await createTestSession();
  const app = createApp(database.db, 5173, auth);
  try {
    expect((await app.inject({ method: 'GET', url: '/api/alerts/incidents' })).statusCode).toBe(
      401,
    );
    expect(
      (
        await app.inject({
          method: 'PUT',
          url: '/api/alerts/incidents/1/acknowledgement',
          headers: { origin: 'http://localhost:5173' },
        })
      ).statusCode,
    ).toBe(401);
    const headers = { cookie, origin: 'http://localhost:5173' };
    const acknowledged = await app.inject({
      method: 'PUT',
      url: '/api/alerts/incidents/1/acknowledgement',
      headers,
    });
    expect(acknowledged.statusCode).toBe(200);
    await checkAcknowledgedList(app, headers);
    expect(acknowledged.json()).toMatchObject({
      incidentId: 1,
      actor: expect.stringMatching(/^user:/u),
    });
    expect(db.prepare('SELECT ended_at FROM service_incidents WHERE id=1').get()).toEqual({
      ended_at: null,
    });
    await checkSilence(app, headers);
    expect(
      db.prepare("SELECT action FROM audit_events WHERE action LIKE 'alert-%' ORDER BY id").all(),
    ).toEqual([
      { action: 'alert-incident-acknowledge' },
      { action: 'alert-silence-create' },
      { action: 'alert-silence-cancel' },
    ]);
  } finally {
    await app.close();
    database.close();
  }
});

function discardRestore(app: ReturnType<typeof createApp>, headers: Record<string, string>) {
  return app.inject({
    method: 'POST',
    url: '/api/alerts/restore/resolve',
    headers,
    payload: { choice: 'discard' },
  });
}

it('requires an authenticated explicit choice to resume a restored queue', async () => {
  const database = createDatabase(':memory:');
  const { auth, cookie } = await createTestSession();
  const app = createApp(database.db, 5173, auth, undefined, [], undefined, {
    alertRestoreMode: true,
  });
  try {
    const origin = 'http://localhost:5173';
    expect((await app.inject({ method: 'GET', url: '/api/alerts/restore' })).statusCode).toBe(401);
    expect(
      (
        await app.inject({
          method: 'POST',
          url: '/api/alerts/restore/resolve',
          headers: { origin },
          payload: { choice: 'resume' },
        })
      ).statusCode,
    ).toBe(401);
    const headers = { cookie, origin };
    expect(
      (await app.inject({ method: 'GET', url: '/api/alerts/restore', headers })).json(),
    ).toMatchObject({ pausedAt: expect.any(Number) });
    expect((await discardRestore(app, headers)).statusCode).toBe(200);
    expect(
      (await app.inject({ method: 'GET', url: '/api/alerts/restore', headers })).json(),
    ).toBeNull();
    expect((await discardRestore(app, headers)).statusCode).toBe(404);
  } finally {
    await app.close();
    database.close();
  }
});
