// @vitest-environment happy-dom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { keepReading } from './refresh';
import type { Slide } from './slides';
import { usePlayback } from './use-playback';

const HOUR = 60 * 60 * 1000;

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const slide = (id: string, seconds: number) =>
  ({ id, screen: 'services', seconds }) as unknown as Slide;

it('turns through a day of pages and screens in order, without piling up timers', async () => {
  const slides = [slide('a', 30), slide('b', 20), slide('c', 10)];
  const { result, unmount } = renderHook(() => usePlayback(slides, false));
  act(() => result.current.measure('b', { pages: 3, extra: 0 }));

  // One cycle is a, three pages of b, then c.
  const cycle: [string, number][] = [
    ['a', 30],
    ['b', 20],
    ['b', 20],
    ['b', 20],
    ['c', 10],
  ];
  const turns = ((24 * HOUR) / 100_000) * cycle.length;
  let timers = 0;
  for (let turn = 0; turn < turns; turn++) {
    const [id, seconds] = cycle[turn % cycle.length]!;
    expect(result.current.slide?.id).toBe(id);
    // oxlint-disable-next-line no-await-in-loop -- each turn follows the previous one
    await act(() => vi.advanceTimersByTimeAsync(seconds * 1000));
    timers = Math.max(timers, vi.getTimerCount());
  }

  expect(timers).toBe(1);
  unmount();
  expect(vi.getTimerCount()).toBe(0);
});

it('keeps reading through a day of outages and recoveries with one read at a time', async () => {
  let server = true;
  let open = 0;
  let most = 0;
  const done = vi.fn<() => void>();
  const stop = keepReading({
    read: async () => {
      most = Math.max(most, ++open);
      await Promise.resolve();
      open--;
      if (!server) throw new Error('down');
    },
    done,
    failed: () => {},
  });

  for (let hour = 0; hour < 24; hour++) {
    server = hour % 3 !== 0;
    // oxlint-disable-next-line no-await-in-loop -- each hour follows the previous one
    await vi.advanceTimersByTimeAsync(HOUR);
    expect(vi.getTimerCount()).toBe(1);
  }

  expect(most).toBe(1);
  // Sixteen hours with the server up, one read every 30 seconds.
  expect(done.mock.calls.length).toBeGreaterThan(16 * 115);
  stop();
  expect(vi.getTimerCount()).toBe(0);
});
