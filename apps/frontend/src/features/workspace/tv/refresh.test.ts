// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { keepReading, retryDelay } from './refresh';

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

it('backs off up to a minute', () => {
  expect([1, 2, 3, 4, 5, 9].map((n) => retryDelay(n))).toEqual([
    5000, 10_000, 20_000, 40_000, 60_000, 60_000,
  ]);
});

it('retries sooner after a failure and returns to the usual pace', async () => {
  let fails = true;
  const read = vi.fn<() => Promise<number>>(async () => {
    if (fails) throw new Error('down');
    return 1;
  });
  const done = vi.fn<(value: number) => void>();
  const failed = vi.fn<() => void>();
  const stop = keepReading({ read, done, failed });
  await vi.advanceTimersByTimeAsync(0);
  expect(failed).toHaveBeenCalledTimes(1);
  fails = false;
  await vi.advanceTimersByTimeAsync(5000);
  expect(done).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(29_999);
  expect(read).toHaveBeenCalledTimes(2);
  await vi.advanceTimersByTimeAsync(1);
  expect(read).toHaveBeenCalledTimes(3);
  stop();
  await vi.advanceTimersByTimeAsync(120_000);
  expect(read).toHaveBeenCalledTimes(3);
  expect(vi.getTimerCount()).toBe(0);
});

it('gives up on a read that never answers', async () => {
  const failed = vi.fn<() => void>();
  const stop = keepReading({ read: () => new Promise<never>(() => {}), done: () => {}, failed });
  await vi.advanceTimersByTimeAsync(20_000);
  expect(failed).toHaveBeenCalledTimes(1);
  stop();
});
