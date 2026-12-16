// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, renderHook, waitFor } from '@testing-library/react';
import { useWakeLock } from './use-wake-lock';

afterEach(() => {
  cleanup();
  Reflect.deleteProperty(navigator, 'wakeLock');
});

const provide = (request: () => Promise<unknown>) =>
  Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request } });

it('says when the browser has no wake lock', () => {
  expect(renderHook(() => useWakeLock(true)).result.current).toBe('unsupported');
});

it('reports a refusal', async () => {
  provide(async () => {
    throw new Error('denied');
  });
  const { result } = renderHook(() => useWakeLock(true));
  await waitFor(() => expect(result.current).toBe('rejected'));
});

it('asks again when the page returns, and releases on leaving', async () => {
  const release = vi.fn<() => Promise<void>>(async () => {});
  const locks: { released: boolean; release: () => Promise<void> }[] = [];
  provide(async () => {
    const lock = { released: false, release };
    locks.push(lock);
    return lock;
  });
  const { result, unmount } = renderHook(() => useWakeLock(true));
  await waitFor(() => expect(result.current).toBe('active'));
  // The browser releases it when the page is hidden.
  locks[0]!.released = true;
  document.dispatchEvent(new Event('visibilitychange'));
  await waitFor(() => expect(locks).toHaveLength(2));
  unmount();
  expect(release).toHaveBeenCalledTimes(1);
});
