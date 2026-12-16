import type { DatabaseSync } from 'node:sqlite';
import { count, inArray } from 'drizzle-orm';
import { z } from 'zod';
import { specSchema, type AssetSummary } from '@homora/contracts';
import {
  inventoryCategories,
  inventoryLocations,
  inventoryMonitorLinks,
  syncDatabase,
} from '@homora/db';
import { reviewState, warrantyState } from '@homora/shared';
import type { AssetRow } from '../lookups.js';
import { placementIndex } from '../placement-index.js';

export const storedSpecs = (text: string) => z.array(specSchema).parse(JSON.parse(text));
export const serverToday = () => new Date().toISOString().slice(0, 10);

/** What a page of summaries needs, read once rather than per row. */
export function viewContext(db: DatabaseSync) {
  const store = syncDatabase(db);
  return {
    categories: new Map(
      store
        .select()
        .from(inventoryCategories)
        .all()
        .map((row) => [row.id, { uid: row.uid, key: row.key, name: row.name }]),
    ),
    locations: new Map(
      store
        .select()
        .from(inventoryLocations)
        .all()
        .map((row) => [row.id, row]),
    ),
    links: (ids: readonly number[]) =>
      new Map(
        store
          .select({ assetId: inventoryMonitorLinks.assetId, n: count() })
          .from(inventoryMonitorLinks)
          .where(inArray(inventoryMonitorLinks.assetId, [...ids]))
          .groupBy(inventoryMonitorLinks.assetId)
          .all()
          .map((row) => [row.assetId, row.n]),
      ),
    placement: placementIndex(db),
  };
}
type ViewContext = ReturnType<typeof viewContext>;

export function summaries(context: ViewContext, rows: readonly AssetRow[], today: string) {
  const links = context.links(rows.map((row) => row.id));
  return rows.map((row): AssetSummary => {
    const { placement } = context;
    const location = context.locations.get(placement.locationOf(row.id) ?? 0);
    const rack = placement.rackOf(row.id);
    return {
      uid: row.uid,
      kind: row.kind,
      name: row.name,
      manufacturer: row.manufacturer,
      model: row.model,
      serial: row.serial,
      assetTag: row.assetTag,
      category: context.categories.get(row.categoryId)!,
      lifecycle: row.lifecycle,
      archived: row.archivedAt !== null,
      location: location ? { uid: location.uid, name: location.name } : null,
      installedIn: placement.hostOf(row.id),
      rack: rack
        ? { uid: rack.uid, name: rack.name, startU: rack.startU, heightU: rack.heightU }
        : null,
      warrantyUntil: row.warrantyUntil,
      warranty: warrantyState(row.warrantyUntil, today),
      nextReview: row.nextReview,
      review: reviewState(row.nextReview, today),
      linkCount: links.get(row.id) ?? 0,
    };
  });
}
