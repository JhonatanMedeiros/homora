import { integrations } from '@homora/contracts';
import { useApiQuery } from '@/lib/server-state';

/** The connections whose integration declares a capability; undefined until both lists answer. */
export function useCapableConnections(
  capability: 'network-summary' | 'router-ports' | 'speedtest-results',
) {
  const list = useApiQuery(integrations.connections);
  const catalog = useApiQuery(integrations.catalog);
  const types = new Set(
    catalog.data
      ?.filter((entry) => entry.capabilities.includes(capability))
      .map((entry) => entry.type),
  );
  return {
    connections: catalog.data && list.data?.filter((connection) => types.has(connection.type)),
    isError: list.isError || catalog.isError,
  };
}
