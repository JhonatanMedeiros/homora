import { afterAll, afterEach, expect, it } from 'vitest';
import { createAppTestContext } from '../../test-support/app-test-context.js';

const context = await createAppTestContext();
const { app, cookie } = context;
afterAll(context.close);
afterEach(context.clean);

const headers = { origin: 'http://localhost:5173', cookie };
const get = (url: string) => app.inject({ method: 'GET', url, headers: { cookie } });

async function seed() {
  const created = await app.inject({
    method: 'POST',
    url: '/api/services',
    headers,
    payload: {
      name: 'Wiki',
      url: 'http://192.168.1.20:8080/wiki?token=INERT-TOKEN#INERT-FRAGMENT',
      category: 'Docs',
      description: 'INERT-NOTE',
      allowPrivate: true,
    },
  });
  expect(created.statusCode).toBe(201);
}

it('reviews and downloads the same reviewed copy and leaves the private export unchanged', async () => {
  await seed();
  const privateCopy = (await get('/api/config/export?format=json')).body;
  expect(privateCopy).toContain('INERT-TOKEN');

  const query = 'share=true&format=json&hideHosts=true&removeText=true';
  const review = (await get(`/api/config/export/share-review?${query}`)).json();
  expect(review.changed).toMatchObject({ query: 1, fragment: 1, host: 1 });
  expect(review.removed).toMatchObject({ descriptions: 1, runbooks: false });
  expect(review.functionLost).toEqual([
    { name: 'Wiki', field: 'address', linkName: null, changes: ['query', 'fragment', 'host'] },
  ]);
  expect(review.notDetected).toBe(true);

  const shared = await get(`/api/config/export?${query}`);
  expect(shared.headers['content-disposition']).toContain('homora-shared-copy.json');
  for (const marker of ['INERT-TOKEN', 'INERT-FRAGMENT', 'INERT-NOTE', '192.168.1.20'])
    expect(shared.body).not.toContain(marker);
  // The saved configuration is the same afterwards.
  expect((await get('/api/config/export?format=json')).body).toBe(privateCopy);
  // And the shared file can be imported like any other.
  const preview = await app.inject({
    method: 'POST',
    url: '/api/config/import/preview',
    headers,
    payload: { content: shared.body },
  });
  expect(preview.statusCode).toBe(200);
});

it('never includes runbooks or the inventory in a shared copy, even when asked', async () => {
  await seed();
  const shared = await get(
    '/api/config/export?share=true&format=json&runbooks=true&inventory=true',
  );
  expect(shared.statusCode).toBe(200);
  expect(shared.body).not.toMatch(/"runbooks"|"inventory"/);
});

it('requires a session', async () => {
  expect(
    (await app.inject({ method: 'GET', url: '/api/config/export/share-review' })).statusCode,
  ).toBe(401);
});
