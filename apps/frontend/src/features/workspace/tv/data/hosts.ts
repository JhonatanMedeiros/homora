import type { Service } from '@homora/shared';
import {
  buildHostView,
  type HostConnection,
  type HostInventories,
} from '@/features/topology/hosts';
import { allows, namesShown, type TvMonitor, type TvView } from '../profiles/index';
import type { TvPrivacy } from '../profiles/index';

export type TvGuest = { key: string; name: string | null; running: boolean; monitors: TvMonitor[] };
export type TvHost = {
  key: string;
  name: string | null;
  online: boolean | null;
  guests: TvGuest[];
};

/**
 * Hosts and guests with the monitors the profile shows. Host and guest names are hostnames: they
 * are numbered instead unless Technical asked for infrastructure details.
 */
export function projectHosts(
  view: TvView,
  services: Service[],
  connections: HostConnection[],
  inventories: HostInventories,
  privacy: TvPrivacy,
  generic: { host: (n: number) => string; guest: (n: number) => string },
): TvHost[] {
  const shown = new Map(view.monitors.map((monitor) => [monitor.id, monitor]));
  const visible = services.filter((service) => shown.has(service.id));
  const detailed = allows(privacy, 'infrastructure');
  const named = namesShown(privacy);
  let hosts = 0;
  let guests = 0;
  const nameOf = (real: string, make: (n: number) => string, n: number) => {
    if (!named) return null;
    return detailed ? real : make(n);
  };
  return buildHostView(visible, connections, inventories).nodes.map((node) => ({
    key: node.key,
    name: nameOf(node.node.name, generic.host, ++hosts),
    online: node.node.status === 'unknown' ? null : node.node.status === 'online',
    guests: node.guests.map((group) => ({
      key: group.key,
      name: nameOf(group.guest.name, generic.guest, ++guests),
      running: group.guest.status === 'running',
      monitors: group.services.map((service) => shown.get(service.id)!),
    })),
  }));
}
