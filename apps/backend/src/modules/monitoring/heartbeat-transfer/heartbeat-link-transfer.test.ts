import { afterAll, expect, it } from 'vitest';
import { createAppTestContext } from '../../../test-support/app-test-context.js';

const context = await createAppTestContext();
afterAll(() => context.close());

it('warns when an imported association has no matching card and imports the heartbeat unlinked', async () => {
  const { app, cookie } = context;
  const headers = { cookie, origin: 'http://localhost:5173' };
  const content = JSON.stringify({
    version: 8,
    groups: [],
    heartbeats: [
      {
        name: 'Unlinked job',
        service: { category: 'Absent', url: 'https://example.test/' },
        schedule: { kind: 'interval', intervalMs: 60_000, anchor: 0 },
        toleranceMs: 60_000,
        maxRuntimeMs: null,
      },
    ],
  });
  const payload = { source: 'homora', content };
  const preview = await app.inject({
    method: 'POST',
    url: '/api/config/import/preview',
    headers,
    payload,
  });
  expect(preview.statusCode).toBe(200);
  expect(preview.json().plan.issues).toEqual(
    expect.arrayContaining([expect.objectContaining({ code: 'heartbeat-service-missing' })]),
  );
  const applied = await app.inject({
    method: 'POST',
    url: '/api/config/import/apply',
    headers,
    payload,
  });
  expect(applied.statusCode).toBe(200);
  const list = await app.inject({ url: '/api/heartbeats', headers });
  expect(list.json()).toMatchObject([{ name: 'Unlinked job', serviceId: null, enabled: false }]);
});
