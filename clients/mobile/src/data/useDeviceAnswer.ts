import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import type { Connection, DeviceAnswer } from './api';
import { useServer } from './ServerProvider';

const POLL_MS = 60_000;

type Held<T> = {
  key: string;
  connection: Connection;
  value: T | null;
  failure: Extract<DeviceAnswer<T>, { ok: false }>['failure'] | null;
};

/**
 * What one screen reads besides the status, kept in memory only. `key` names what is asked, and
 * `ask` is null while it cannot be. `value` is the last good answer for this key; `failure` says why
 * the latest attempt failed. Both are null while the first answer is on its way.
 */
export function useDeviceAnswer<T>(
  key: string,
  ask: ((connection: Connection) => Promise<DeviceAnswer<T>>) | null,
) {
  const { connection, refresh } = useServer();
  const [held, setHeld] = useState<Held<T> | null>(null);
  const [attempt, setAttempt] = useState(0);
  const enabled = ask !== null;

  useEffect(() => {
    if (!connection || !ask) return;
    let current = true;
    const run = async () => {
      const result = await ask(connection);
      if (!current) return;
      // The status request erases what a refused token had read.
      if (!result.ok && result.failure === 'unauthorized') void refresh();
      setHeld((previous) => {
        if (result.ok) return { key, connection, value: result.value, failure: null };
        const same = previous?.key === key && previous.connection === connection;
        const keep = same && result.failure !== 'unauthorized' && result.failure !== 'not-found';
        return { key, connection, value: keep ? previous.value : null, failure: result.failure };
      });
    };
    // Polls only while the app is on screen, and asks again as soon as it returns.
    const tick = () => {
      if (AppState.currentState === 'active') void run();
    };
    void run();
    const timer = setInterval(tick, POLL_MS);
    const subscription = AppState.addEventListener('change', tick);
    return () => {
      current = false;
      clearInterval(timer);
      subscription.remove();
    };
    // `ask` is rebuilt on every render; `key` and `enabled` say when it asks something else.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [connection, key, enabled, refresh, attempt]);

  const retry = useCallback(() => setAttempt((value) => value + 1), []);
  const shown = held?.key === key && held.connection === connection ? held : null;
  return { value: shown?.value ?? null, failure: shown?.failure ?? null, retry };
}
