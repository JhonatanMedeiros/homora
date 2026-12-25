/** Manual topology links in force. Which record an access point is stays with its connection. */
import type { DatabaseSync } from 'node:sqlite';
import { asc, isNull } from 'drizzle-orm';
import type { InventorySection } from '@homora/contracts';
import {
  inventoryAssets,
  inventorySubnets,
  inventoryTopologyLinks,
  inventoryVlans,
  syncDatabase,
} from '@homora/db';

export function readTopologyLinks(db: DatabaseSync): Pick<InventorySection, 'links'> {
  const store = syncDatabase(db);
  const uids = (table: typeof inventoryAssets | typeof inventorySubnets | typeof inventoryVlans) =>
    new Map(
      store
        .select({ id: table.id, uid: table.uid })
        .from(table)
        .all()
        .map((row) => [row.id, row.uid]),
    );
  const assets = uids(inventoryAssets);
  const subnets = uids(inventorySubnets);
  const vlans = uids(inventoryVlans);
  const target = (row: typeof inventoryTopologyLinks.$inferSelect) => {
    if (row.internet) return { type: 'internet' as const };
    if (row.peerAssetId !== null)
      return { type: 'device' as const, uid: assets.get(row.peerAssetId)!, medium: row.medium! };
    if (row.subnetId !== null) return { type: 'subnet' as const, uid: subnets.get(row.subnetId)! };
    return { type: 'vlan' as const, uid: vlans.get(row.vlanId!)! };
  };
  const links = store
    .select()
    .from(inventoryTopologyLinks)
    .where(isNull(inventoryTopologyLinks.endedAt))
    .orderBy(asc(inventoryTopologyLinks.id))
    .all()
    .flatMap((row): NonNullable<InventorySection['links']> => {
      if (row.accessPointKey !== null) return [];
      const to = target(row);
      return [{ assetUid: assets.get(row.assetId)!, to, label: row.label }];
    });
  // Left out when empty, so a file without links stays readable by earlier releases.
  return links.length > 0 ? { links } : {};
}
