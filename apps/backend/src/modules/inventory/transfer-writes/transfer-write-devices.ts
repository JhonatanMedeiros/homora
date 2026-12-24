/** Network profiles of the records this import creates; a stored one is never changed. */
import type { InventorySection } from '@homora/contracts';
import { writeProfile } from '../devices/index.js';
import { assetRow } from '../lookups.js';
import { attempt, local, localOrNull, type ImportContext } from '../transfer-context.js';

export function writeDevices(context: ImportContext, section: InventorySection) {
  for (const { assetUid, standalone, hostUid, ...profile } of section.devices ?? []) {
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
