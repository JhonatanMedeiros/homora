import { createDatabase, getSqliteHandle } from '@homora/db';
import { expect, it } from 'vitest';
import { createApp } from '../../../app.js';
import { createTestSession } from '../../../test-support/test-auth.js';

const rule = (patch: object) => ({
  id: 1,
  priority: 10,
  enabled: true,
  selector: {},
  action: { kind: 'discard' },
  ...patch,
});

it('answers 400 to invalid references and lets unexpected failures reach the 500 handler', async () => {
  const database = createDatabase(':memory:');
  const db = getSqliteHandle(database.db);
  const { auth, cookie } = await createTestSession();
  const app = createApp(database.db, 5173, auth);
  const headers = { cookie, origin: 'http://localhost:5173' };
  const compare = (rules: object[]) =>
    app.inject({ method: 'POST', url: '/api/alerts/rules/compare', headers, payload: { rules } });
  const simulate = () =>
    app.inject({
      method: 'POST',
      url: '/api/alerts/rules/simulate',
      headers,
      payload: { monitorId: 99, groupId: null, eventType: 'down', severity: 'warning' },
    });
  try {
    expect((await compare([rule({ selector: { monitorIds: [99] } })])).statusCode).toBe(400);
    expect((await compare([rule({}), rule({})])).statusCode).toBe(400);
    expect((await simulate()).statusCode).toBe(400);

    db.exec('DROP TABLE alert_decisions');
    expect((await compare([rule({})])).statusCode).toBe(500);
    db.exec('DROP TABLE notification_channels');
    const failed = await app.inject({
      method: 'POST',
      url: '/api/alerts/rules/simulate',
      headers,
      payload: { monitorId: null, groupId: null, eventType: 'down', severity: 'warning' },
    });
    expect(failed.statusCode).toBe(500);
  } finally {
    await app.close();
    database.close();
  }
});

it('does the same when saving a rule', async () => {
  const database = createDatabase(':memory:');
  const db = getSqliteHandle(database.db);
  const { auth, cookie } = await createTestSession();
  const app = createApp(database.db, 5173, auth);
  const headers = { cookie, origin: 'http://localhost:5173' };
  const { id: _id, ...payload } = rule({});
  const create = (body: object) =>
    app.inject({ method: 'POST', url: '/api/alerts/rules', headers, payload: body });
  const update = (body: object) =>
    app.inject({
      method: 'PUT',
      url: '/api/alerts/rules/1',
      headers,
      payload: { value: body, expected: { id: 1, ...payload } },
    });
  try {
    expect((await create(payload)).statusCode).toBe(201);
    // The priority is already taken.
    expect((await create(payload)).statusCode).toBe(400);
    expect((await update({ ...payload, selector: { monitorIds: [99] } })).statusCode).toBe(400);
    db.exec('DROP TABLE audit_events');
    expect((await create({ ...payload, priority: 11 })).statusCode).toBe(500);
    expect((await update({ ...payload, priority: 12 })).statusCode).toBe(500);
  } finally {
    await app.close();
    database.close();
  }
});
