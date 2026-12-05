import { expect, it } from 'vitest';
import { createDatabase, getSqliteHandle } from '@homora/db';
import type { OnboardingState } from '@homora/shared';
import { createApp } from '../../app.js';
import { createTestSession } from '../../test-support/test-auth.js';

async function setup() {
  const database = createDatabase(':memory:');
  const { auth, cookie } = await createTestSession();
  const app = createApp(database.db, 5173, auth);
  const sqlite = getSqliteHandle(database.db);
  const headers = { origin: 'http://localhost:5173', cookie };
  const get = async () =>
    (await app.inject({ method: 'GET', url: '/api/onboarding', headers })).json<OnboardingState>();
  const put = (payload: object) =>
    app.inject({ method: 'PUT', url: '/api/onboarding', headers, payload });
  const done = async () => (await get()).steps.filter((step) => step.done).map((step) => step.id);
  return { app, sqlite, get, put, done };
}

it('starts with nothing done on a fresh installation', async () => {
  const { app, get } = await setup();
  const state = await get();
  expect(state.dismissed).toBe(false);
  expect(state.steps.map((step) => step.id)).toEqual([
    'service',
    'checked',
    'notifications',
    'sign-in',
    'connection',
    'device',
    'agent',
  ]);
  expect(state.steps.map((step) => step.done)).not.toContain(true);
  expect(state.steps.map((step) => step.skipped)).not.toContain(true);
  await app.close();
});

it('marks steps done from what already exists, so upgrades keep their progress', async () => {
  const { app, sqlite, done } = await setup();
  sqlite.exec(`
      INSERT INTO monitors(id, name) VALUES (1, 'Router'), (2, 'Probe');
      INSERT INTO services(id, url, category, description) VALUES (1, 'http://router', 'Net', '');
      INSERT INTO service_observations(service_id, signature, observation) VALUES (2, 's', '{}');
    `);
  // A probe's result is not a service check.
  expect(await done()).toEqual(['service']);
  sqlite.exec(
    `INSERT INTO service_observations(service_id, signature, observation) VALUES (1, 's', '{}')`,
  );
  expect(await done()).toEqual(['service', 'checked']);
  await app.close();
});

it('ignores disabled channels and revoked agents', async () => {
  const { app, sqlite, done } = await setup();
  sqlite.exec(`
      INSERT INTO notification_channels(name, type, secret, enabled, created_at)
        VALUES ('off', 'webhook', 'x', 0, '2026-01-01');
      INSERT INTO agent_identities(id, name, token_hash, scopes, revoked_at, created_at)
        VALUES ('a', 'old', 'h', '[]', 1, 1);
    `);
  expect(await done()).toEqual([]);
  await app.close();
});

it('stores dismissal and skipped optional steps', async () => {
  const { app, put, get } = await setup();
  expect((await put({ dismissed: true, skipped: ['agent', 'agent'] })).statusCode).toBe(200);
  const state = await get();
  expect(state.dismissed).toBe(true);
  expect(state.steps.filter((step) => step.skipped).map((step) => step.id)).toEqual(['agent']);
  expect(
    (await put({ dismissed: false })).json<OnboardingState>().steps.find((s) => s.id === 'agent')
      ?.skipped,
  ).toBe(true);
  await app.close();
});

it('refuses to skip an essential step and unknown fields', async () => {
  const { app, put } = await setup();
  expect((await put({ skipped: ['service'] })).statusCode).toBe(400);
  expect((await put({ extra: 1 })).statusCode).toBe(400);
  await app.close();
});
