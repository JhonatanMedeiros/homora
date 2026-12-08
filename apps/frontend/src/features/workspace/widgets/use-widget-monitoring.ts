import { useRef, useState } from 'react';
import type { MonitoringIncidents } from '@homora/widgets';
import type { MonitoringQuery, MonitoringReading } from '@homora/widgets/ui';
import { readIncidents } from './widget-monitoring-reads';
import { usePolling } from '@/hooks/use-polling';

/** Each mounted widget owns its request and last good result. */
export function useWidgetMonitoring(query: MonitoringQuery | null): MonitoringReading {
  const key = JSON.stringify(query);
  const [state, setState] = useState<{ key: string; reading: MonitoringReading }>({
    key,
    reading: { status: 'loading' },
  });
  const lastRef = useRef<{ key: string; data: MonitoringIncidents | null }>({ key, data: null });

  usePolling(
    async (signal) => {
      const options = JSON.parse(key) as MonitoringQuery;
      try {
        const data = await readIncidents(
          options,
          AbortSignal.any([signal, AbortSignal.timeout(15_000)]),
        );
        if (signal.aborted) return;
        lastRef.current = { key, data };
        setState({
          key,
          reading: { status: 'ready', data, stale: Date.now() - data.generatedAt > 120_000 },
        });
      } catch {
        if (signal.aborted) return;
        const last = lastRef.current.key === key ? lastRef.current.data : null;
        setState({
          key,
          reading: last ? { status: 'ready', data: last, stale: true } : { status: 'error' },
        });
      }
    },
    60_000,
    { enabled: key !== 'null', resetKey: key },
  );

  return state.key === key ? state.reading : { status: 'loading' };
}
