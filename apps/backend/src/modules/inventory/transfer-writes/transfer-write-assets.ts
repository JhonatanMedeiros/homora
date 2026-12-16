/** Records: one that is already here is left alone, unless the person asks for a copy. */
import type { InventorySection } from '@homora/contracts';
import { inventoryAssets, syncDatabase } from '@homora/db';
import { eq } from 'drizzle-orm';
import { insertAsset } from '../assets/index.js';
import { newUid } from '../lookups.js';
import { attempt, local, localOrNull, notice, type ImportContext } from '../transfer-context.js';

export function writeAssets(
  context: ImportContext,
  section: InventorySection,
  copy: ReadonlySet<string>,
) {
  const held = syncDatabase(context.db)
    .select({ uid: inventoryAssets.uid, serial: inventoryAssets.serial })
    .from(inventoryAssets)
    .all();
  const uids = new Set(held.map((row) => row.uid));
  const serials = new Set(held.map((row) => row.serial.toLocaleLowerCase('en')).filter(Boolean));
  for (const item of section.assets) {
    const {
      uid,
      categoryUid,
      locationUid,
      nextReview: _nextReview,
      archived: _archived,
      endedOn: _endedOn,
      ...input
    } = item;
    const exists = uids.has(uid);
    const entry = { uid, type: 'asset' as const, name: input.name };
    if (exists && !copy.has(uid)) {
      context.report.records.push({ ...entry, status: 'existing' });
      continue;
    }
    const created = exists ? newUid() : uid;
    const added = attempt(context, input.name, () =>
      insertAsset(
        context.db,
        {
          ...input,
          categoryUid: local(context, categoryUid),
          locationUid: localOrNull(context, locationUid),
        },
        { uid: created },
      ),
    );
    if (!added) continue;
    context.ids.set(uid, created);
    context.fresh.add(uid);
    context.report.records.push({ ...entry, status: exists ? 'copy' : 'new' });
    if (serials.has(input.serial.toLocaleLowerCase('en')))
      notice(context, 'possible-duplicate', input.name);
  }
}

/** Archiving comes last: an archived record takes no new history. */
export function finishAssets(context: ImportContext, section: InventorySection) {
  for (const item of section.assets) {
    if (!context.fresh.has(item.uid)) continue;
    syncDatabase(context.db)
      .update(inventoryAssets)
      .set({
        nextReview: item.nextReview,
        archivedAt: item.archived ? Date.now() : null,
        endedOn: item.endedOn,
      })
      .where(eq(inventoryAssets.uid, local(context, item.uid)))
      .run();
  }
}
