import type { Service } from '@homora/shared';
import { type Dependency } from '@/features/topology/dependencies';
import { type HostConnection, type HostInventories } from '@/features/topology/hosts';
import { type ServiceStatus } from '@/lib/services';
import { type MapEdit } from '@/features/topology/use-host-map-editing';
import { type MapView } from '@/features/topology/host-map-filter';
import type { HostMapServicePanelProps } from '@/features/topology/use-host-map-service-panel';

export type Props = {
  edit?: MapEdit;
  cardDetails?: (service: Service) => Pick<HostMapServicePanelProps, 'monitor' | 'extras'>;
  /** Manual dependencies, shown as "Depends on" and "Used by". */
  dependencies?: Dependency[];
  /** "May be affected through ..." hints by service id, from manual dependencies. */
  notes?: Record<number, string>;
  /** Name of the page a service is on; undefined with a single page. */
  pageName?: (service: Service) => string | undefined;
  /** When the open incident of a service began, if it has one. */
  downSince?: (service: Service) => number | undefined;
  services: Service[];
  connections: HostConnection[];
  inventories: HostInventories;
  statuses: Record<number, ServiceStatus>;
  blockedIds: Set<number>;
  onRefresh: () => void;
  onListView: () => void;
  /** Leaves the map for the Home cards. */
  onHome?: () => void;
  onOpenCard: (service: Service) => void;
  onChangeHost: (service: Service) => void;
  onAddService?: () => void;
};

export const EMPTY_VIEW = (services: Service[]): MapView => ({
  collapsed: new Set(),
  dimmedNodes: new Set(),
  dimmedContainers: new Set(),
  dimmedGuests: new Set(),
  dimmedServices: new Set(),
  matches: null,
  counts: { all: services.length, problems: 0, unlinked: 0 },
});
