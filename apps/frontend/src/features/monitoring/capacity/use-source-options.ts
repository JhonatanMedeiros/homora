import { discovery, integrations } from '@homora/contracts';
import { hasInventoryDomain } from '@homora/integrations';
import type { Maturity } from '@/components/maturity-badge';
import { useApiQuery } from '@/lib/server-state';
import type { SourceOption } from './capacity-import';

const SOURCE_MATURITY: Partial<Record<string, Maturity>> = { proxmox: 'experimental' };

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
        maturity: SOURCE_MATURITY[item.type],
      })),
  ];
}
