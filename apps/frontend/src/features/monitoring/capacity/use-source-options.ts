import { discovery, integrations } from '@homora/contracts';
import { hasInventoryDomain } from '@homora/integrations';
import { useApiQuery } from '@/lib/server-state';
import type { SourceOption } from './capacity-import';

export function useSourceOptions(): SourceOption[] {
  const agents = useApiQuery(discovery.sources);
  const connections = useApiQuery(integrations.connections);
  return [
    ...(agents.data?.sources ?? [])
      .filter((item) => item.revoked === 0)
      .map((item) => ({ value: `agent|${item.id}`, name: item.name, kind: 'agent' as const })),
    ...(connections.data ?? [])
      .filter((item) => hasInventoryDomain(item.type, 'hosts'))
      .map((item) => ({
        value: `integration-host|${item.id}`,
        name: item.name,
        kind: 'integration-host' as const,
        type: item.type,
      })),
  ];
}
