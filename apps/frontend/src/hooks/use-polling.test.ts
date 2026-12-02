// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { usePolling } from './use-polling';

function setVisibility(state: DocumentVisibilityState) {
  Object.defineProperty(document, 'visibilityState', {
    configurable: true,
    value: state,
  });
  document.dispatchEvent(new Event('visibilitychange'));
}

describe('usePolling', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    setVisibility('visible');
  });

  afterEach(() => {
    vi.useRealTimers();
    setVisibility('visible');
  });

  it('runs immediately by default and polls after each completion', async () => {
    const fn = vi.fn();
    renderHook(() => usePolling(fn, 10_000));

    expect(fn).toHaveBeenCalledTimes(1);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(10_000);
    });
    expect(fn).toHaveBeenCalledTimes(2);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(10_000);
    });
    expect(fn).toHaveBeenCalledTimes(3);
  });

  it('skips the immediate call when immediate is false', async () => {
    const fn = vi.fn();
    renderHook(() => usePolling(fn, 10_000, { immediate: false }));

    expect(fn).toHaveBeenCalledTimes(0);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(10_000);
    });
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('pauses when the tab becomes hidden and refreshes on return', async () => {
    const fn = vi.fn();
    renderHook(() => usePolling(fn, 15_000));

    expect(fn).toHaveBeenCalledTimes(1);

    await act(async () => {
      setVisibility('hidden');
      await vi.advanceTimersByTimeAsync(60_000);
    });
    expect(fn).toHaveBeenCalledTimes(1);

    await act(async () => {
      setVisibility('visible');
      await Promise.resolve();
    });
    expect(fn).toHaveBeenCalledTimes(2);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(15_000);
    });
    expect(fn).toHaveBeenCalledTimes(3);
  });

  it('waits until visible when mounted while hidden', async () => {
    setVisibility('hidden');
    const fn = vi.fn();
    renderHook(() => usePolling(fn, 15_000));

    await act(async () => {
      await vi.advanceTimersByTimeAsync(30_000);
    });
    expect(fn).toHaveBeenCalledTimes(0);

    await act(async () => {
      setVisibility('visible');
      await Promise.resolve();
    });
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('aborts the signal on unmount and stops polling', async () => {
    let seenSignal: AbortSignal | undefined;
    const fn = vi.fn((signal: AbortSignal) => {
      seenSignal = signal;
    });
    const { unmount } = renderHook(() => usePolling(fn, 10_000));

    expect(seenSignal?.aborted).toBe(false);
    unmount();
    expect(seenSignal?.aborted).toBe(true);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(30_000);
    });
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('aborts previous cycle and restarts when resetKey changes', async () => {
    const signals: AbortSignal[] = [];
    const fn = vi.fn((signal: AbortSignal) => {
      signals.push(signal);
    });
    const { rerender } = renderHook(({ key }) => usePolling(fn, 10_000, { resetKey: key }), {
      initialProps: { key: 'a' },
    });

    expect(fn).toHaveBeenCalledTimes(1);
    expect(signals[0]?.aborted).toBe(false);

    rerender({ key: 'b' });
    expect(signals[0]?.aborted).toBe(true);
    expect(fn).toHaveBeenCalledTimes(2);
    expect(signals[1]?.aborted).toBe(false);
  });

  it('does not poll when enabled is false and resumes when enabled becomes true', async () => {
    const fn = vi.fn();
    const { rerender } = renderHook(({ enabled }) => usePolling(fn, 10_000, { enabled }), {
      initialProps: { enabled: false },
    });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(30_000);
    });
    expect(fn).toHaveBeenCalledTimes(0);

    rerender({ enabled: true });
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('continues polling after callback rejections', async () => {
    const fn = vi.fn().mockRejectedValueOnce(new Error('boom')).mockResolvedValue(undefined);
    renderHook(() => usePolling(fn, 10_000));

    await act(async () => {
      await Promise.resolve();
      await vi.advanceTimersByTimeAsync(10_000);
    });
    expect(fn).toHaveBeenCalledTimes(2);
  });
});
