import { useState } from 'react';
import type { UptimeRange } from '@homora/shared';
import { monitoring, maintenance, services, incidents as incidentRoutes } from '@homora/contracts';
import { usePolling } from '@/hooks/use-polling';
import { api } from '@/lib/api-client';

type Loaded<T> = { key: string; value: T } | { key: string; failed: true };

/** One reading of the detail page, reloaded every minute; the key keeps stale data of another request out. */
function useReading<T>(key: string, read: (signal: AbortSignal) => Promise<T>, version = 0) {
  const [state, setState] = useState<Loaded<T>>();
  usePolling(
    async (signal) => {
      try {
        const value = await read(signal);
        if (!signal.aborted) setState({ key, value });
      } catch {
        if (!signal.aborted)
          setState((previous) => (previous?.key === key ? previous : { key, failed: true }));
      }
    },
    60_000,
    { resetKey: `${key}#${version}` },
  );
  const current = state?.key === key ? state : undefined;
  return {
    data: current && 'value' in current ? current.value : undefined,
    failed: Boolean(current && 'failed' in current),
  };
}

/**
 * Everything the detail page shows for one service. `version` reloads the maintenance windows,
 * `incidentsVersion` the incidents.
 */
export function useServiceDetail(
  id: number,
  latencyRange: UptimeRange,
  version = 0,
  incidentsVersion = 0,
) {
  const raw = { id: String(id) };
  const uptime = (range: UptimeRange) => (signal: AbortSignal) =>
    api.request(services.serviceUptime, { params: raw, query: { range }, signal });
  const day = useReading(`${id}/uptime/24h`, uptime('24h'));
  const week = useReading(`${id}/uptime/7d`, uptime('7d'));
  const month = useReading(`${id}/uptime/30d`, uptime('30d'));
  const latency = useReading(`${id}/latency/${latencyRange}`, (signal) =>
    api.request(monitoring.latency, { params: raw, query: { range: latencyRange }, signal }),
  );
  const insights = useReading(`${id}/insights`, (signal) =>
    api.request(monitoring.insights, { params: { id }, signal }),
  );
  const incidents = useReading(
    `${id}/incidents`,
    (signal) => api.request(incidentRoutes.list, { params: raw, query: { limit: 100 }, signal }),
    incidentsVersion,
  );
  const windows = useReading(
    `${id}/maintenance`,
    (signal) => api.request(maintenance.ofService, { params: { id }, signal }),
    version,
  );
  return {
    uptime: { '24h': day.data, '7d': week.data, '30d': month.data },
    latency: latency.data,
    insights: insights.data,
    incidents: incidents.data?.incidents,
    maintenance: windows.data?.windows,
    maintenanceFailed: windows.failed,
    failed: day.failed && insights.failed && incidents.failed,
    insightsFailed: insights.failed,
    incidentsFailed: incidents.failed,
    latencyFailed: latency.failed,
  };
}
