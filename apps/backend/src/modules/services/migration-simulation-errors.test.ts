import { afterAll, expect, it, vi } from 'vitest';
import { createAppTestContext } from '../../test-support/app-test-context.js';

// oxlint-disable-next-line typescript/no-floating-promises -- Bun awaits the hoisted mock factory.
vi.mock('./transfer/migration-simulation.js', async (original) => ({
  ...(await original<typeof import('./transfer/migration-simulation.js')>()),
  simulateMigration: () => {
    throw new Error('synthetic failure');
  },
}));

const { app, cookie, close } = await createAppTestContext();
afterAll(close);

it('lets an unexpected simulation failure reach the 500 handler', async () => {
  const response = await app.inject({
    method: 'POST',
    url: '/api/config/migration/simulate',
    headers: { origin: 'http://localhost:5173', cookie },
    payload: { destination: 'empty' },
  });
  expect(response.statusCode).toBe(500);
  expect(response.body).not.toContain('synthetic failure');
});
