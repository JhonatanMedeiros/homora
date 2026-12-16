import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import type { Connection, DeviceAnswer } from './api';
import { isExpired, type Saved } from './history';
import { useServer } from './ServerProvider';
import { connectionGeneration } from './sync';

const POLL_MS = 60_000;

/** How one kind of answer is kept to be read without a connection. */
export type Offline<T> = {
  load: (pairing: string) => Saved<T> | undefined;
  /** Null forgets it: the server no longer has what was asked. */
  save: (pairing: string, value: T | null) => void;
};

type Failure<T> = Extract<DeviceAnswer<T>, { ok: false }>['failure'];

type Held<T> = {
  key: string;
  connection: Connection;
  value: T | null;
  /** When `value` was received, and whether it answers the latest attempt. */
  at: number;
  current: boolean;
  failure: Failure<T> | null;
};

/**
 * What one screen reads besides the status. `key` names what is asked, and `ask` is null while it
 * cannot be. `value` is the last good answer for this key, from memory or from the offline history;
 * `savedAt` says from when, once it is no longer what the server says. `failure` says why the latest
 * attempt failed. Both are null while the first answer is on its way.
 */
export function useDeviceAnswer<T>(
  key: string,
  ask: ((connection: Connection) => Promise<DeviceAnswer<T>>) | null,
  offline?: Offline<T>,
) {
  const { connection, refresh } = useServer();
  const [held, setHeld] = useState<Held<T> | null>(null);
  const [attempt, setAttempt] = useState(0);
  const enabled = ask !== null;
  // Both are rebuilt on every render. The poll reads the latest ones without subscribing to them.
  const askRef = useRef(ask);
  const offlineRef = useRef(offline);
  const requestedAttempt = useRef(attempt);
  useEffect(() => {
    askRef.current = ask;
    offlineRef.current = offline;
  });

  useEffect(() => {
    const generation = attempt;
    requestedAttempt.current = generation;
    if (!connection || !enabled) return;
    let current = true;
    const same = (previous: Held<T> | null): previous is Held<T> =>
      previous?.key === key && previous.connection === connection;
    const run = async () => {
      const askNow = askRef.current;
      if (!askNow) return;
      const server = connectionGeneration();
      const pending = askNow(connection);
      // What was saved shows while the answer is on its way.
      await Promise.resolve();
      const saved = offlineRef.current?.load(connection.id);
      if (current && saved)
        setHeld((previous) =>
          same(previous) && previous.value
            ? previous
            : { key, connection, ...saved, current: false, failure: null },
        );
      const result = await pending;
      // An answer of a connection already left is neither shown nor kept.
      if (!current || !Object.is(requestedAttempt.current, generation)) return;
      if (server !== connectionGeneration()) return;
      // The status request erases what a refused token had read.
      if (!result.ok && result.failure === 'unauthorized') void refresh();
      if (result.ok) offlineRef.current?.save(connection.id, result.value);
      else if (result.failure === 'not-found') offlineRef.current?.save(connection.id, null);
      setHeld((previous) => {
        const at = Date.now();
        if (result.ok)
          return { key, connection, value: result.value, at, current: true, failure: null };
        const keep =
          same(previous) &&
          result.failure !== 'unauthorized' &&
          result.failure !== 'not-found' &&
          !isExpired(previous.at, at);
        return {
          key,
          connection,
          value: keep ? previous.value : null,
          at: keep ? previous.at : 0,
          current: false,
          failure: result.failure,
        };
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
  }, [connection, key, enabled, refresh, attempt]);

  const retry = useCallback(() => setAttempt((value) => value + 1), []);
  const shown = held?.key === key && held.connection === connection ? held : null;
  return {
    value: shown?.value ?? null,
    savedAt: shown?.value && !shown.current ? shown.at : null,
    failure: shown?.failure ?? null,
    retry,
  };
}
