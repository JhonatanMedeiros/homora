import { useState } from 'react';
import { isRecord } from '@homora/utils';
import { integrationTelemetrySource } from '@homora/integrations';
import { supportsSource } from '@homora/widgets';
import { systemTelemetryWidget } from '@homora/widgets/system-telemetry';
import { integrations } from '@homora/contracts';
import { readConnection } from '@/features/connections/connection-reading';
import { usePolling } from '@/hooks/use-polling';
import { api } from '@/lib/api-client';

const hasSystemTelemetry = (type: string) =>
  supportsSource(systemTelemetryWidget.source, integrationTelemetrySource(type));
import { widgetStats, type WidgetStat } from '@/features/connections/connection-model';

export type SystemStats =
  | { status: 'loading' }
  | { status: 'none' }
  | { status: 'error' }
  | { status: 'node-unavailable' }
  | { status: 'ready'; stats: WidgetStat[] };

const REFRESH_MS = 60_000;

/**
 * System telemetry for the top bar, polled from an integration with that capability.
 * Only CPU, memory, and disk are surfaced; VMs and containers remain on cards.
 */
export function useSystemStats(enabled: boolean): SystemStats {
  const [state, setState] = useState<SystemStats>({ status: 'loading' });

  usePolling(
    async (signal) => {
      try {
        let selected: string | null = null;
        try {
          selected = localStorage.getItem('homora-top-bar-connection');
        } catch {
          /* No saved preference. */
        }
        let connectionId: number | undefined;
        let integrationType: string | undefined;
        if (selected && /^[1-9]\d*$/.test(selected)) {
          connectionId = Number(selected);
          const connections = await api.request(integrations.connections, { signal });
          const type = connections.find((item) => item.id === connectionId)?.type;
          if (type !== undefined && hasSystemTelemetry(type)) integrationType = type;
        } else {
          const list = await api.request(integrations.widgets, { signal });
          const widget = list.find((item) => hasSystemTelemetry(item.type));
          connectionId = widget?.integrationId;
          integrationType = widget?.type;
        }
        if (signal.aborted) return;
        if (!connectionId) return setState({ status: 'none' });
        if (!integrationType) return setState({ status: 'error' });
        const body = await readConnection(connectionId, signal);
        if (isRecord(body.data) && body.data.unavailable === true)
          return setState({ status: 'node-unavailable' });
        const stats = widgetStats(integrationType, body.data)?.filter(
          (stat) => stat.id !== undefined,
        );
        if (signal.aborted) return;
        setState(stats && stats.length > 0 ? { status: 'ready', stats } : { status: 'error' });
      } catch {
        if (!signal.aborted) setState({ status: 'error' });
      }
    },
    REFRESH_MS,
    { enabled },
  );

  return state;
}
