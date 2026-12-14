import { useEffect, useRef } from 'react';

/**
 * Calls `onDone` after `ms` of running time. Stopping keeps what is left; a new `key` or length
 * starts over. A device that slept gets one call on waking, not one per missed period.
 */
export function useCountdown(key: string, ms: number, running: boolean, onDone: () => void) {
  const left = useRef({ key, total: ms, ms });
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });
  useEffect(() => {
    if (left.current.key !== key || left.current.total !== ms)
      left.current = { key, total: ms, ms };
    if (!running) return;
    const started = Date.now();
    const timer = window.setTimeout(() => {
      left.current = { key: '', total: 0, ms: 0 };
      done.current();
    }, left.current.ms);
    return () => {
      window.clearTimeout(timer);
      left.current.ms = Math.max(0, left.current.ms - (Date.now() - started));
    };
  }, [key, ms, running]);
}
