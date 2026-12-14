import { useRef, useState } from 'react';
import { integrations, type PageWidget } from '@homora/contracts';
import { useApiQuery } from '@/lib/server-state';
import { usePolling } from '@/hooks/use-polling';
import { readPageWidgets } from '@/features/workspace/widgets/page-widget-readings';
import type { CardWidgetState } from '@/features/workspace/widgets/use-card-widgets';

type Ready = CardWidgetState & { status: 'ready' };

/** Readings of the integration widgets a profile selected; nothing else is read. */
export function useConnectionReadings(widgets: PageWidget[]) {
  const connected = widgets.filter((widget) => widget.connectionId !== null);
  const connections = useApiQuery(integrations.connections, undefined, {
    enabled: connected.length > 0,
  });
  const [readings, setReadings] = useState<Record<number, CardWidgetState>>({});
  const lastGood = useRef<Record<number, Ready>>({});
  usePolling(
    async (signal) => {
      const next = await readPageWidgets(
        connected,
        connections.data ?? [],
        lastGood.current,
        signal,
      );
      if (next) setReadings(next);
    },
    60_000,
    {
      enabled: connected.length > 0 && connections.data !== undefined,
      resetKey: connected.map((widget) => widget.id).join(','),
    },
  );
  return readings;
}
