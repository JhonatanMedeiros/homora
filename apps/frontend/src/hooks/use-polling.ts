import { useEffect, useRef } from 'react';

export interface UsePollingOptions {
  /** Whether polling is active. Defaults to `true`. */
  enabled?: boolean;
  /** Whether to run `callback` immediately when mounted, enabled, or reset. Defaults to `true`. */
  immediate?: boolean;
  /**
   * Optional key that restarts the polling cycle when changed, aborting any in-flight request from
   * the previous cycle.
   */
  resetKey?: unknown;
}

const isHidden = () => document.visibilityState === 'hidden';

function startPollingLoop(
  callbackRef: { current: (signal: AbortSignal) => void | Promise<void> },
  intervalMs: number,
  immediate: boolean,
  resetKey: unknown,
): () => void {
  const controller = new AbortController();
  const { signal } = controller;
  let timer: number | undefined;
  let inFlight = false;

  const clearTimer = () => {
    if (timer !== undefined) {
      window.clearTimeout(timer);
      timer = undefined;
    }
  };
  const schedule = () => {
    clearTimer();
    if (signal.aborted || isHidden() || !Number.isFinite(intervalMs) || intervalMs <= 0) return;
    timer = window.setTimeout(() => {
      timer = undefined;
      void run();
    }, intervalMs);
  };
  const run = async () => {
    if (signal.aborted || isHidden() || inFlight) return;
    clearTimer();
    inFlight = true;
    try {
      await callbackRef.current(signal);
    } catch {
      /* Callers handle their own errors so polling can continue. */
    } finally {
      inFlight = false;
      if (!signal.aborted && !isHidden()) schedule();
    }
  };
  const onVisibilityChange = () => {
    if (signal.aborted) return;
    if (isHidden()) clearTimer();
    else if (!inFlight) void run();
  };
  document.addEventListener('visibilitychange', onVisibilityChange);
  if (!isHidden()) (immediate ? run : schedule)();
  return () => {
    controller.abort(resetKey);
    clearTimer();
    document.removeEventListener('visibilitychange', onVisibilityChange);
  };
}

/**
 * Runs an async or sync polling callback on a fixed delay after each completion, pausing while the
 * document is hidden and refreshing cleanly when the tab becomes visible again. Passes an
 * `AbortSignal` that aborts on unmount, disable, or `resetKey` change.
 */
export function usePolling(
  callback: (signal: AbortSignal) => void | Promise<void>,
  intervalMs: number,
  options?: UsePollingOptions,
): void {
  const enabled = options?.enabled ?? true;
  const immediate = options?.immediate ?? true;
  const resetKey = options?.resetKey;

  const callbackRef = useRef(callback);
  useEffect(() => {
    callbackRef.current = callback;
  });

  useEffect(() => {
    if (!enabled) return;
    return startPollingLoop(callbackRef, intervalMs, immediate, resetKey);
  }, [enabled, intervalMs, immediate, resetKey]);
}
