import type { MonitorSettings, Service } from '@homora/shared';
import type { HealthSources } from './use-health-sources';
import type { useServices } from '@/features/catalog/use-services';
import { summarizeStatus } from '@/features/monitoring/status-summary';
import { deriveHomeProbes } from '@/features/workspace/home-probes-model';
import type { StatusFilter } from '@/features/workspace/status-filter-model';
import { hostLabel, type Impact } from '@/features/topology/hosts';
import type { useHostInventory } from '@/features/topology/use-host-inventory';
import { isQuiet } from '@/features/workspace/acknowledgements';

type ServicesData = ReturnType<typeof useServices>;

type Input = {
  data: ServicesData;
  hostData: ReturnType<typeof useHostInventory>;
  /** Why each card is down, when its host or guest explains it. */
  impacts: Map<number, Impact>;
  statusCounts: Record<StatusFilter, number>;
  statusFilter: StatusFilter;
  /** Probes follow the status filter only while browsing the plain Services view. */
  browsing: boolean;
};

/**
 * The one reading of health shared by the Home, Services and Maintenance, so the header pill, the
 * sidebar counts and the summary can never disagree.
 */
export function deriveHealth(
  sources: HealthSources,
  { data, hostData, impacts, statusCounts, statusFilter, browsing }: Input,
) {
  const { services, statuses, blockedIds } = data;
  const { overview, attention, clock } = sources;
  const monitorSettings: Record<number, MonitorSettings> | undefined = overview?.settings;
  const isDown = (service: Service) =>
    statuses[service.id]?.status === 'unavailable' && !blockedIds.has(service.id);
  const probes = deriveHomeProbes({
    probes: sources.probeList.probes,
    statuses,
    monitorSettings,
    measurementReason: overview?.measurement?.reason,
    browsing,
    statusFilter,
    statusCounts,
  });
  const downNow = [...services.filter((service) => isDown(service)), ...probes.downProbes];
  const entries = [...services, ...probes.probeStatusItems];
  const summary = summarizeStatus({
    services: entries,
    statuses,
    blockedIds,
    overview,
    now: clock,
    probeIds: probes.probeIds,
    stale: data.statusError,
  });
  const causeOf = (service: Service | null | undefined) => {
    const link = service?.host;
    const kind = service ? impacts.get(service.id) : undefined;
    if (!link || (kind !== 'host-offline' && kind !== 'guest-stopped')) return;
    const sameHost = (item: Service) =>
      item.host?.connectionId === link.connectionId &&
      item.host.node === link.node &&
      (kind === 'host-offline' || item.host.vmid === link.vmid);
    const label = hostLabel(service, hostData.connections, hostData.inventories);
    return {
      kind,
      host: kind === 'guest-stopped' && label?.kind === 'found' ? label.guest.name : link.node,
      affected: services.filter((item) => sameHost(item) && impacts.get(item.id) === kind).length,
    };
  };
  const quietNow = (id: number) => isQuiet(attention.marks[id], overview?.open[id]?.id, clock);
  return { ...probes, isDown, downNow, entries, summary, causeOf, quietNow };
}

export type Health = ReturnType<typeof deriveHealth>;
