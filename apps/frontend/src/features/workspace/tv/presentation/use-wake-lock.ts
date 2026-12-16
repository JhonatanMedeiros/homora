import { useEffect, useState } from 'react';

export type WakeLockStatus = 'off' | 'unsupported' | 'active' | 'rejected';

/**
 * Asks the browser to keep the screen on while presenting. The browser drops the lock when the
 * page is hidden, so it is asked again on return. It may refuse, and hardware may still sleep.
 */
export function useWakeLock(wanted: boolean): WakeLockStatus {
  const [answer, setAnswer] = useState<'active' | 'rejected' | 'off'>('off');
  const supported = 'wakeLock' in navigator;
  useEffect(() => {
    if (!wanted || !supported) return;
    let stopped = false;
    let lock: WakeLockSentinel | null = null;
    let asking = false;
    const ask = async () => {
      if (asking || document.visibilityState !== 'visible' || (lock && !lock.released)) return;
      asking = true;
      try {
        const next = await navigator.wakeLock.request('screen');
        if (stopped) return void next.release();
        lock = next;
        setAnswer('active');
      } catch {
        if (!stopped) setAnswer('rejected');
      } finally {
        asking = false;
      }
    };
    const back = () => void ask();
    document.addEventListener('visibilitychange', back);
    back();
    return () => {
      stopped = true;
      document.removeEventListener('visibilitychange', back);
      void lock?.release().catch(() => {});
    };
  }, [wanted, supported]);
  if (!wanted) return 'off';
  return supported ? answer : 'unsupported';
}
