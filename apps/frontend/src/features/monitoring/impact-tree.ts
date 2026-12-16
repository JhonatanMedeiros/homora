import type { Service } from '@homora/shared';
import type { HostPath } from '@/features/topology/host-paths';

export type ImpactGuest = {
  key: string;
  guest: NonNullable<HostPath['guest']>;
  services: Service[];
};
export type ImpactHost = {
  key: string;
  node: string;
  nodeStatus: HostPath['nodeStatus'];
  guests: ImpactGuest[];
  /** On this node, with no guest the inventory can name. */
  services: Service[];
};
export type ImpactTree = { hosts: ImpactHost[]; direct: Service[] };

/** The services of one cause under their node and guest; the ones without a path hang directly. */
export function impactTree(members: Service[], paths: Map<number, HostPath>): ImpactTree {
  const hosts = new Map<string, ImpactHost>();
  const direct: Service[] = [];
  for (const service of members) {
    const path = paths.get(service.id);
    if (!path) {
      direct.push(service);
      continue;
    }
    const key = `${path.connectionId}:${path.node}`;
    const host = hosts.get(key) ?? {
      key,
      node: path.node,
      nodeStatus: path.nodeStatus,
      guests: [],
      services: [],
    };
    hosts.set(key, host);
    if (!path.guest) {
      host.services.push(service);
      continue;
    }
    const guestKey = `${key}:${path.guest.type}:${path.guest.vmid}`;
    const found = host.guests.find((item) => item.key === guestKey);
    if (found) found.services.push(service);
    else host.guests.push({ key: guestKey, guest: path.guest, services: [service] });
  }
  return { hosts: [...hosts.values()], direct };
}
