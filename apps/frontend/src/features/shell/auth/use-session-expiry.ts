import { useEffect, useRef } from 'react';
import { account } from '@homora/contracts';
import { watchSession } from '@/lib/session-guard';
import { api } from '@/lib/api-client';
import { queryClient } from '@/lib/server-state';

/** Calls `onExpire` once when the session ends while the app is open, even in a tab left behind. */
export function useSessionExpiry(authenticated: boolean, onExpire: () => void) {
  // The latest callback, so a new function on every render does not restart the watching.
  const latest = useRef(onExpire);
  useEffect(() => {
    latest.current = onExpire;
  });
  useEffect(() => {
    if (!authenticated) return;
    let active = true;
    const expire = () => {
      if (!active) return;
      active = false;
      // What was read for this session does not outlive it, on screen or in memory.
      queryClient.clear();
      latest.current();
    };
    const stop = watchSession(expire);
    // A tab left in the background may have outlived its session: check when it comes back.
    const recheck = () => {
      if (document.visibilityState !== 'visible') return;
      api
        .request(account.status)
        .then((value) => {
          if (!value.authenticated) expire();
          return null;
        })
        .catch(() => {});
    };
    document.addEventListener('visibilitychange', recheck);
    return () => {
      active = false;
      stop();
      document.removeEventListener('visibilitychange', recheck);
    };
  }, [authenticated]);
}
