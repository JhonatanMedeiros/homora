import { expect, it, vi } from 'vitest';
import { createDatabase, getSqliteHandle } from '@homora/db';
import { createApp } from '../app.js';
import { createTestSession } from '../test-support/test-auth.js';

const announced = vi.hoisted(() => [] as { event: string; message: string; url: string | null }[]);
// Delivery is covered elsewhere; this records what reaches the channels.
vi.mock('../notifications/index.js', async (importOriginal) => {
  const original = await importOriginal<typeof import('../notifications/index.js')>();
  return {
    ...original,
    createNotifications: (...args: Parameters<typeof original.createNotifications>) => {
      const real = original.createNotifications(...args);
      return {
        ...real,
        announce: (event: { event: string; message: string }, url: string | null) =>
          void announced.push({ event: event.event, message: event.message, url }),
      };
    },
  };
});
vi.mock('../monitoring/monitor.js', () => ({
  createServiceMonitor: () => ({
    run: async () => {},
    invalidate: async () => {},
    snapshot: () => ({}),
  }),
  startServiceMonitor: () => () => {},
}));

async function setup() {
  announced.length = 0;
  const database = createDatabase(':memory:');
  const { auth, cookie } = await createTestSession();
  const app = createApp(database.db, 5173, auth);
  const sqlite = getSqliteHandle(database.db);
  const headers = { origin: 'http://localhost:5173', cookie };
  const id = (
    await app.inject({
      method: 'POST',
      url: '/api/services',
      headers,
      payload: { name: 'NAS', url: 'https://nas.example.test', category: 'Storage' },
    })
  ).json<{ id: number }>().id;
  const send = (method: 'POST' | 'PATCH' | 'DELETE' | 'GET', url: string, payload?: object) =>
    app.inject({ method, url: `/api/services/${id}/incidents${url}`, headers, payload });
  return { app, sqlite, headers, id, send };
}

/** A reported incident with a private note and a public resolution. */
async function reportAndResolve(send: Awaited<ReturnType<typeof setup>>['send']) {
  const reported = await send('POST', '', {
    phase: 'investigating',
    message: '  Power cut  ',
    isPublic: true,
  });
  const { incident, update } = reported.json();
  const note = await send('POST', `/${incident.id}/updates`, {
    phase: 'monitoring',
    message: 'Power back',
    isPublic: false,
  });
  const resolved = await send('POST', `/${incident.id}/updates`, {
    phase: 'resolved',
    message: 'All good',
    isPublic: true,
  });
  return { reported, incident, update, note, resolved };
}

it('requires a session for every read and write', async () => {
  const { app, id } = await setup();
  const origin = { origin: 'http://localhost:5173' };
  const routes = [
    ['POST', `/api/services/${id}/incidents`],
    ['GET', `/api/services/${id}/incidents/1/updates`],
    ['POST', `/api/services/${id}/incidents/1/updates`],
    ['PATCH', `/api/services/${id}/incidents/1/updates/1`],
    ['DELETE', `/api/services/${id}/incidents/1/updates/1`],
  ] as const;
  const codes = await Promise.all(
    routes.map(
      async ([method, url]) =>
        (await app.inject({ method, url, headers: origin, payload: {} })).statusCode,
    ),
  );
  expect(codes).toEqual(routes.map(() => 401));
  await app.close();
});

it('reports and resolves by hand, notifying only the opening and the resolution', async () => {
  const { app, send } = await setup();
  const { reported, incident, update, note, resolved } = await reportAndResolve(send);
  expect(reported.statusCode).toBe(201);
  expect(incident).toMatchObject({ origin: 'manual', reason: 'manual', endedAt: null });
  expect(update).toMatchObject({ message: 'Power cut', author: { kind: 'user' } });
  expect(note.statusCode).toBe(201);
  expect(resolved.json().incident.endedAt).toEqual(expect.any(Number));
  expect(announced).toEqual([
    { event: 'reported', message: 'Power cut', url: 'https://nas.example.test/' },
    { event: 'reported-resolved', message: 'All good', url: 'https://nas.example.test/' },
  ]);
  const again = await send('POST', '', { phase: 'identified', message: 'again', isPublic: false });
  expect(again.statusCode).toBe(201);
  const twice = await send('POST', '', { phase: 'identified', message: 'twice', isPublic: false });
  expect(twice.statusCode).toBe(409);
  await app.close();
});

it('edits and deletes updates, keeping the report, and audits every write', async () => {
  const { app, sqlite, send } = await setup();
  const { incident, update, note } = await reportAndResolve(send);
  const path = `/${incident.id}/updates`;
  const edit = await send('PATCH', `${path}/${update.id}`, { message: 'Power cut in the rack' });
  expect(edit.json()).toMatchObject({
    message: 'Power cut in the rack',
    editedAt: expect.any(Number),
  });
  expect((await send('DELETE', `${path}/${update.id}`)).statusCode).toBe(409);
  expect((await send('DELETE', `${path}/${note.json().update.id}`)).statusCode).toBe(204);
  const list = await send('GET', path);
  expect(list.json().updates.map((u: { phase: string }) => u.phase)).toEqual([
    'investigating',
    'resolved',
  ]);
  expect(
    sqlite
      .prepare(
        "SELECT action,actor LIKE 'user:%' AS byUser FROM audit_events WHERE action LIKE 'incident-%' ORDER BY id",
      )
      .all(),
  ).toEqual(
    [
      'incident-report',
      'incident-update',
      'incident-update',
      'incident-update-edit',
      'incident-update-delete',
    ].map((action) => ({ action, byUser: 1 })),
  );
  expect(announced).toHaveLength(2);
  await app.close();
});

it('rejects malformed reports', async () => {
  const { app, send } = await setup();
  const bad = [
    { phase: 'resolved', message: 'x', isPublic: false },
    { phase: 'fixed', message: 'x', isPublic: false },
    { phase: 'identified', message: '', isPublic: false },
    { phase: 'identified', message: 'x'.repeat(1001), isPublic: false },
    { phase: 'identified', message: 'x', isPublic: false, author: 'agent:1' },
    { phase: 'identified', message: 'x' },
  ];
  const codes = await Promise.all(
    bad.map(async (payload) => (await send('POST', '', payload)).statusCode),
  );
  expect(codes).toEqual(bad.map(() => 400));
  await app.close();
});

it('answers 404 for unknown targets and 400 for an empty edit', async () => {
  const { app, headers, id, send } = await setup();
  const post = (url: string, payload: object) =>
    app.inject({ method: 'POST', url, headers, payload });
  const good = { phase: 'identified', message: 'x', isPublic: false };
  expect((await post('/api/services/9999/incidents', good)).statusCode).toBe(404);
  expect((await post(`/api/services/${id}/incidents/9999/updates`, good)).statusCode).toBe(404);
  const incident = (await send('POST', '', good)).json().incident;
  expect((await send('PATCH', `/${incident.id}/updates/1`, {})).statusCode).toBe(400);
  const elsewhere = await app.inject({
    method: 'GET',
    url: `/api/services/9999/incidents/${incident.id}/updates`,
    headers,
  });
  expect(elsewhere.statusCode).toBe(404);
  await app.close();
});
