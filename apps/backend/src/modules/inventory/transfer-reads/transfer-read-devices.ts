/** The typed network profiles. Sightings and consent stay in this installation. */
import type { DatabaseSync } from 'node:sqlite';
import { eq } from 'drizzle-orm';
import { deviceProfileInput, type InventorySection } from '@homora/contracts';
import { inventoryAssets, inventoryDevices, syncDatabase } from '@homora/db';
import { deviceTypeOf } from '@homora/shared';
import { storedList } from '../devices/index.js';

export function readDevices(db: DatabaseSync): Pick<InventorySection, 'devices'> {
  const store = syncDatabase(db);
  const uids = new Map(
    store
      .select({ id: inventoryAssets.id, uid: inventoryAssets.uid })
      .from(inventoryAssets)
      .all()
      .map((row) => [row.id, row.uid]),
  );
  const devices = store
    .select()
    .from(inventoryDevices)
    .innerJoin(inventoryAssets, eq(inventoryAssets.id, inventoryDevices.assetId))
    .orderBy(inventoryDevices.assetId)
    .all()
    .map(({ inventory_devices: row }) => {
      const profile = deviceProfileInput.parse({
        icon: row.icon,
        tags: storedList(row.tags),
        linkType: row.linkType,
        // Left out when nobody chose one, so such a file stays readable by earlier releases.
        deviceType: deviceTypeOf(row.deviceType) ?? undefined,
        macs: storedList(row.macs),
        hostUid: uids.get(row.hostId ?? 0) ?? null,
      });
      return Object.assign(profile, {
        assetUid: uids.get(row.assetId)!,
        standalone: row.origin === 'device',
      });
    });
  // Left out when empty, so a file without devices stays readable by earlier releases.
  return devices.length > 0 ? { devices } : {};
}
