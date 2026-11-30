import type { DeviceRange } from '@homora/device-contract';
import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { fetchServiceDetail, type DetailResult } from './api';
import { useServer } from './ServerProvider';

const POLL_MS = 60_000;

/**
 * The detail of one service while its screen is open. It is kept in memory only. Null while the
 * first answer for this service and period is on its way.
 */
export function useServiceDetail(id: number, range: DeviceRange, enabled: boolean) {
  const { connection, refresh } = useServer();
  const key = `${id}:${range}`;
  const [answer, setAnswer] = useState<{ key: string; result: DetailResult } | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!connection || !enabled) return;
    let current = true;
    const ask = async () => {
      if (AppState.currentState !== 'active') return;
      const result = await fetchServiceDetail(connection, id, range);
      if (!current) return;
      // The status request erases what a refused token had read.
      if (!result.ok && result.failure === 'unauthorized') void refresh();
      setAnswer({ key: `${id}:${range}`, result });
    };
    void ask();
    const timer = setInterval(() => void ask(), POLL_MS);
    return () => {
      current = false;
      clearInterval(timer);
    };
  }, [connection, enabled, id, range, refresh, attempt]);

  const retry = useCallback(() => setAttempt((value) => value + 1), []);
  return { result: answer?.key === key ? answer.result : null, retry };
}
