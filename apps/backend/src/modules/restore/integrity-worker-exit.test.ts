import { expect, it, vi } from 'vitest';
import { passesIntegrityCheck } from './integrity.js';

const workers: Map<string, (value: unknown) => void>[] = [];
// oxlint-disable-next-line typescript/no-floating-promises -- Bun awaits the hoisted mock factory.
vi.mock('node:worker_threads', () => ({
  Worker: class {
    handlers = new Map<string, (value: unknown) => void>();
    constructor() {
      workers.push(this.handlers);
    }
    once(event: string, handler: (value: unknown) => void) {
      this.handlers.set(event, handler);
    }
  },
}));

it('answers only once the worker is gone, so nothing still holds the copy', async () => {
  let answer: boolean | undefined;
  const check = passesIntegrityCheck('copy.sqlite').then((ok) => (answer = ok));
  workers[0]!.get('message')!(true);
  await Promise.resolve();
  expect(answer).toBeUndefined();
  workers[0]!.get('exit')!(0);
  await check;
  expect(answer).toBe(true);
});
