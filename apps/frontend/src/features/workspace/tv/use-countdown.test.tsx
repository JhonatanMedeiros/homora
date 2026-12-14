// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, renderHook } from '@testing-library/react';
import { useCountdown } from './use-countdown';

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it('keeps the time left across a pause', () => {
  const done = vi.fn<() => void>();
  const { rerender } = renderHook(({ running }) => useCountdown('a', 10_000, running, done), {
    initialProps: { running: true },
  });
  vi.advanceTimersByTime(6000);
  rerender({ running: false });
  vi.advanceTimersByTime(60_000);
  expect(done).not.toHaveBeenCalled();
  rerender({ running: true });
  vi.advanceTimersByTime(3999);
  expect(done).not.toHaveBeenCalled();
  vi.advanceTimersByTime(1);
  expect(done).toHaveBeenCalledTimes(1);
});
