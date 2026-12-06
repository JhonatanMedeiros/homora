import * as contracts from '@homora/contracts';
import { afterAll, expect, it } from 'vitest';
import { createAppTestContext } from './test-support/app-test-context.js';

const context = await createAppTestContext();
afterAll(() => context.close());

it('registers a route for every contract', async () => {
  await context.app.ready();
  const routes = contracts.routesIn(contracts);
  expect(routes.length).toBeGreaterThan(150);
  const missing = routes
    .filter((route) => !context.app.hasRoute({ method: route.method, url: route.path }))
    .map((route) => `${route.method} ${route.path}`);
  expect(missing).toEqual([]);
});
