import type { Service } from '@homora/shared';
import { findGuest, type HostGuest, type HostInventories, type HostNode } from './hosts';

/** Where a linked service runs, as the inventory that was actually read says. */
export type HostPath = {
  connectionId: number;
  node: string;
  nodeStatus: HostNode['status'];
  /** Absent when the node is offline and the inventory no longer lists the guest. */
  guest?: Pick<HostGuest, 'type' | 'vmid' | 'name' | 'status'>;
};

/**
 * The node and guest under each linked service. A link whose inventory is missing, loading,
 * unreadable or no longer lists the guest has no path: nothing is drawn from the stored link alone.
 */
export function hostPaths(
  services: Service[],
  connections: { id: number }[],
  inventories: HostInventories,
): Map<number, HostPath> {
  const paths = new Map<number, HostPath>();
  for (const service of services) {
    const link = service.host;
    if (!link || !connections.some((item) => item.id === link.connectionId)) continue;
    const inventory = inventories[link.connectionId];
    if (inventory?.status !== 'ready') continue;
    const nodeStatus = inventory.nodes.find((item) => item.name === link.node)?.status ?? 'unknown';
    const guest = findGuest(inventory, link);
    if (!guest && nodeStatus !== 'offline') continue;
    paths.set(service.id, {
      connectionId: link.connectionId,
      node: link.node,
      nodeStatus,
      ...(guest && {
        guest: { type: guest.type, vmid: guest.vmid, name: guest.name, status: guest.status },
      }),
    });
  }
  return paths;
}
