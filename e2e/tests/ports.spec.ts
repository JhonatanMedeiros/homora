import { createServer } from 'node:net';
import { expect, test } from '@playwright/test';
import { freePort, PORTS_PER_WORKER } from '../support/ports.js';

// Needs no Homora container.
const take = (worker: number) => Promise.all([1, 2, 3].map(() => freePort(worker)));

test('gives each worker ports of its own and skips the busy ones', async () => {
  // Slices far from the ones the running workers use.
  const first = await take(20);
  const second = await take(21);
  expect(new Set([...first, ...second]).size).toBe(6);
  expect(Math.max(...first)).toBeLessThan(Math.min(...second));

  const busy = first[2] + PORTS_PER_WORKER * 2 + 1;
  const server = createServer();
  await new Promise<void>((resolve) => {
    server.listen(busy, '127.0.0.1', resolve);
  });
  try {
    expect(await freePort(22)).not.toBe(busy);
  } finally {
    server.close();
  }
});
