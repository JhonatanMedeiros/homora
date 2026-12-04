import * as contracts from '@homora/contracts';
import { afterAll, expect, it } from 'vitest';
import { createAppTestContext } from './test-support/app-test-context.js';

type Declared = { method: string; path: string; access: string };
const isContract = (value: unknown): value is Declared =>
  typeof value === 'object' &&
  value !== null &&
  typeof (value as Declared).method === 'string' &&
  typeof (value as Declared).path === 'string' &&
  typeof (value as Declared).access === 'string';

/** Every route contract the package exports, alone or in a group. */
function declared() {
  const found: Declared[] = [];
  for (const value of Object.values(contracts)) {
    if (isContract(value)) found.push(value);
    else if (typeof value === 'object' && value !== null)
      for (const member of Object.values(value)) if (isContract(member)) found.push(member);
  }
  return found;
}

const context = await createAppTestContext();
afterAll(() => context.close());

it('registers a route for every contract', async () => {
  await context.app.ready();
  const routes = declared();
  expect(routes.length).toBeGreaterThan(150);
  const missing = routes
    .filter((route) => !context.app.hasRoute({ method: route.method, url: route.path }))
    .map((route) => `${route.method} ${route.path}`);
  expect(missing).toEqual([]);
});
