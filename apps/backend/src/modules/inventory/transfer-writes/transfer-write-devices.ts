/** Network profiles of the records this import creates; a stored one is never changed. */
import type { InventorySection } from '@homora/contracts';
import { inventoryAssets, syncDatabase } from '@homora/db';
import { eq } from 'drizzle-orm';
import { deviceProfile, storedList, writeProfile } from '../devices/index.js';
import { assetRow } from '../lookups.js';
import { attempt, local, localOrNull, notice, type ImportContext } from '../transfer-context.js';

type Profile = NonNullable<InventorySection['devices']>[number];

const sameItems = (held: readonly string[], file: readonly string[]) => {
  const items = new Set(file);
  return held.length === items.size && held.every((item) => items.has(item));
};

/** Whether this installation already has everything the file says about the record. */
function alreadyHeld(context: ImportContext, assetId: number, profile: Profile) {
  const held = deviceProfile(context.db, assetId);
  if (!held) return false;
  const host =
    held.hostId === null
      ? null
      : syncDatabase(context.db)
          .select({ uid: inventoryAssets.uid })
          .from(inventoryAssets)
          .where(eq(inventoryAssets.id, held.hostId))
          .get()?.uid;
  return (
    held.icon === profile.icon &&
    held.linkType === profile.linkType &&
    // A file from before types says nothing about one, so it cannot differ.
    (profile.deviceType === undefined || held.deviceType === profile.deviceType) &&
    host === profile.hostUid &&
    sameItems(storedList(held.tags), profile.tags) &&
    sameItems(storedList(held.macs), profile.macs)
  );
}

export function writeDevices(context: ImportContext, section: InventorySection) {
  const kept = new Set(
    context.report.records.flatMap((entry) => (entry.status === 'existing' ? [entry.uid] : [])),
  );
  for (const device of section.devices ?? []) {
    const { assetUid, standalone, hostUid, ...profile } = device;
    if (kept.has(assetUid)) {
      const row = assetRow(context.db, assetUid);
      if (!alreadyHeld(context, row.id, device))
        notice(context, 'network-profile-skipped', row.name);
    }
    if (!context.fresh.has(assetUid)) continue;
    const row = assetRow(context.db, local(context, assetUid));
    const add = (host: string | null) =>
      attempt(context, row.name, () =>
        writeProfile(
          context.db,
          row.id,
          { ...profile, hostUid: host },
          { origin: standalone ? 'device' : 'equipment' },
        ),
      );
    // The profile is what keeps a registered device away from agents, so it goes in even when
    // its host does not.
    if (!add(localOrNull(context, hostUid)) && hostUid) add(null);
  }
}
