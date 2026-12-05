import { useEffect, useState } from 'react';
import { integrations } from '@homora/contracts';
import { hasSystemTelemetry } from '@homora/integrations';
import { api } from '@/lib/api-client';

export type TelemetryConnectionOption = { id: number; name: string; type: string };

export function useTelemetryConnections() {
  const [connections, setConnections] = useState<TelemetryConnectionOption[]>([]);

  useEffect(() => {
    const controller = new AbortController();
    api
      .request(integrations.connections, { signal: controller.signal })
      .then((data) =>
        setConnections(
          data
            .filter((item) => hasSystemTelemetry(item.type))
            .map(({ id, name, type }) => ({ id, name, type })),
        ),
      )
      .catch(() => {});
    return () => controller.abort();
  }, []);

  return connections;
}
