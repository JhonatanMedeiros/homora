import { afterEach, expect, it } from 'vitest';
import { createDatabase } from '@homora/db';

const report = (at: number, reason = 'responding') => ({
  version: 1,
  checks: [{ key: 'nas-web', name: 'NAS web', type: 'http', interval: 60 }],
  results: [{ key: 'nas-web', at, reason, latencyMs: 12, httpStatus: 200 }],
});

let close = async () => {};
afterEach(() => close());

/** A signed-in app with one remote source, and helpers for the person and for the agent. */
async function setup() {
  const { createTestSession } = await import('../../test-support/test-auth.js');
  const { createApp } = await import('../../app.js');
  const db = createDatabase(':memory:');
  const { auth, cookie } = await createTestSession();
  const app = createApp(db.db, 5173, auth);
  close = async () => {
    await app.close();
    db.close();
  };
  const origin = 'http://localhost:5173';
  const send = (method: 'GET' | 'POST' | 'PUT' | 'DELETE', url: string, payload?: object) =>
    app.inject({ method, url, headers: { origin, cookie }, payload });
  const post = (token: string, payload: unknown, extra: Record<string, string> = {}) =>
    app.inject({
      method: 'POST',
      url: '/docker-push/checks',
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json', ...extra },
      payload: JSON.stringify(payload),
    });
  const source = (await send('POST', '/api/discovery/sources', { name: 'Branch' })).json<{
    id: string;
    token: string;
  }>();
  const checksUrl = `/api/discovery/sources/${source.id}/checks`;
  return { app, origin, send, post, source, checksUrl };
}

it('accepts agent reports with the source token only, and lists them without addresses', async () => {
  const { app, origin, send, post, source, checksUrl } = await setup();
  expect((await post(source.token, report(Date.now()), { origin })).statusCode).toBe(403);
  expect((await post('f'.repeat(64), report(Date.now()))).statusCode).toBe(401);
  expect((await post(source.token, { ...report(Date.now()), extra: 1 })).statusCode).toBe(400);
  expect((await post(source.token, { big: 'a'.repeat(129 * 1024) })).statusCode).toBe(413);
  expect((await post(source.token, report(Date.now()))).statusCode).toBe(204);

  expect((await app.inject({ method: 'GET', url: checksUrl })).statusCode).toBe(401);
  const listed = (await send('GET', checksUrl)).json();
  expect(listed.checks).toEqual([
    expect.objectContaining({ key: 'nas-web', monitorId: null, reported: true }),
  ]);
  expect(JSON.stringify(listed)).not.toContain('nas.lan');
  expect((await send('GET', '/api/discovery/sources')).json().sources).toEqual([
    expect.objectContaining({ id: source.id, agentMonitors: 0, checksSilent: false }),
  ]);
});

it('turns an accepted check into a monitor whose name alone is edited here', async () => {
  const { app, origin, send, post, source, checksUrl } = await setup();
  await post(source.token, report(Date.now()));
  const acceptUrl = `${checksUrl}/nas-web/accept`;
  expect(
    (await app.inject({ method: 'POST', url: acceptUrl, headers: { origin } })).statusCode,
  ).toBe(401);
  const accepted = await send('POST', acceptUrl);
  expect(accepted.statusCode).toBe(201);
  const { monitorId } = accepted.json();
  expect((await send('POST', acceptUrl)).statusCode).toBe(409);
  expect((await send('POST', `${checksUrl}/Bad Key/accept`)).statusCode).toBe(400);

  expect((await send('GET', '/api/probes')).json()).toEqual([
    expect.objectContaining({
      id: monitorId,
      name: 'NAS web',
      address: '',
      agent: { sourceId: source.id, name: 'Branch' },
      isPublic: false,
    }),
  ]);
  // What it checks belongs to the agent.
  const renamed = await send('PUT', `/api/probes/${monitorId}`, {
    name: 'Storage',
    address: 'http://10.0.0.9',
    checkType: 'tcp',
  });
  expect(renamed.json()).toMatchObject({ name: 'Storage', address: '', checkType: 'http' });
});

it('records newer results, keeps monitors on revoke and deletes them with the source', async () => {
  const { send, post, source, checksUrl } = await setup();
  await post(source.token, report(Date.now()));
  await send('POST', `${checksUrl}/nas-web/accept`);
  expect((await post(source.token, report(Date.now() + 1000, 'no-response'))).statusCode).toBe(204);
  expect((await send('GET', checksUrl)).json().checks[0].lastResult).toMatchObject({
    status: 'unavailable',
    reason: 'no-response',
  });

  expect((await send('POST', `/api/discovery/sources/${source.id}/revoke`)).statusCode).toBe(204);
  expect((await post(source.token, report(Date.now() + 2000))).statusCode).toBe(401);
  expect((await send('GET', '/api/probes')).json()).toHaveLength(1);
  expect((await send('DELETE', `/api/discovery/sources/${source.id}`)).statusCode).toBe(204);
  expect((await send('GET', '/api/probes')).json()).toEqual([]);
});
