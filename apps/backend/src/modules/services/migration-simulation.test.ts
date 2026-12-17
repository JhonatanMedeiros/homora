import { afterAll, afterEach, expect, it } from 'vitest';
import { createAppTestContext } from '../../test-support/app-test-context.js';

const context = await createAppTestContext();
const { app, cookie } = context;
afterAll(context.close);
afterEach(context.clean);

const headers = { origin: 'http://localhost:5173', cookie };
const get = (url: string) => app.inject({ method: 'GET', url, headers: { cookie } });
const simulate = (payload: Record<string, string>) =>
  app.inject({ method: 'POST', url: '/api/config/migration/simulate', headers, payload });

async function seed() {
  const created = await app.inject({
    method: 'POST',
    url: '/api/services',
    headers,
    payload: { name: 'Wiki', url: 'https://wiki.example.test/', category: 'Docs' },
  });
  expect(created.statusCode).toBe(201);
}

it('simulates into an empty destination and writes nothing', async () => {
  await seed();
  const before = (await get('/api/config/export?format=json')).body;
  const response = await simulate({ destination: 'empty' });
  expect(response.statusCode).toBe(200);
  expect(response.json()).toMatchObject({
    destination: 'empty',
    counts: { source: { services: 1 }, destinationAfter: { services: 1 } },
    totals: { omitted: 0, pending: 0 },
  });
  expect((await get('/api/config/export?format=json')).body).toBe(before);
});

it('compares against an uploaded export and reports collisions', async () => {
  await seed();
  const content = (await get('/api/config/export?format=json')).body;
  const response = await simulate({ destination: 'file', content });
  expect(response.json().collisions).toContainEqual({ kind: 'card', name: 'Wiki', group: 'Docs' });
});

it('refuses a destination that is missing or unreadable', async () => {
  expect((await simulate({ destination: 'file' })).statusCode).toBe(400);
  expect((await simulate({ destination: 'file', content: '{ nope' })).statusCode).toBe(400);
});
