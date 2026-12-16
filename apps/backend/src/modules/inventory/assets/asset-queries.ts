import type { DatabaseSync } from 'node:sqlite';
import { and, asc, eq, isNotNull, isNull, or, sql, type SQL } from 'drizzle-orm';
import type { Asset, AssetPage, AssetQuery, InventoryOverview } from '@homora/contracts';
import { inventoryAssets, inventoryMonitorLinks, syncDatabase } from '@homora/db';
import {
  currencyDigits,
  fromMinorUnits,
  INVENTORY_LIMITS,
  reviewState,
  warrantyState,
  type InstallationFilter,
} from '@homora/shared';
import { serverToday, storedSpecs, summaries, viewContext } from './asset-views.js';
import { assetRow, categoryRow, locationRow, type AssetRow } from '../lookups.js';
import { locationSubtree } from '../location-tree.js';
import type { PlacementIndex } from '../placement-index.js';

const assets = inventoryAssets;

function contains(text: string) {
  const pattern = `%${text.replaceAll(/[\\%_]/gu, '\\$&')}%`;
  return or(
    ...[assets.name, assets.manufacturer, assets.model, assets.assetTag, assets.serial].map(
      (column) => sql`${column} LIKE ${pattern} ESCAPE '\\'`,
    ),
  );
}

/** The filters the database can answer; placement and dates are resolved afterwards. */
function conditions(db: DatabaseSync, query: AssetQuery) {
  const wanted: (SQL | undefined)[] = [
    query.archived === 'true' ? isNotNull(assets.archivedAt) : isNull(assets.archivedAt),
    query.q?.trim() ? contains(query.q.trim()) : undefined,
    query.kind ? eq(assets.kind, query.kind) : undefined,
    query.category ? eq(assets.categoryId, categoryRow(db, query.category).id) : undefined,
    query.lifecycle ? eq(assets.lifecycle, query.lifecycle) : undefined,
  ];
  return and(...wanted);
}

const installationMatches: Record<
  InstallationFilter,
  (row: AssetRow, placement: PlacementIndex) => boolean
> = {
  installed: (row, placement) => placement.isInstalled(row.id),
  spare: (row, placement) =>
    row.kind === 'component' && row.lifecycle === 'active' && !placement.isInstalled(row.id),
  racked: (row, placement) => row.kind === 'equipment' && placement.rackOf(row.id) !== null,
  unracked: (row, placement) => row.kind === 'equipment' && placement.rackOf(row.id) === null,
};

function linkedAssets(db: DatabaseSync, monitorId?: number) {
  return new Set(
    syncDatabase(db)
      .select({ id: inventoryMonitorLinks.assetId })
      .from(inventoryMonitorLinks)
      .where(monitorId ? eq(inventoryMonitorLinks.monitorId, monitorId) : undefined)
      .all()
      .map((row) => row.id),
  );
}

export function listAssets(db: DatabaseSync, query: AssetQuery): AssetPage {
  const today = query.today ?? serverToday();
  const context = viewContext(db);
  const { placement } = context;
  const places = query.location
    ? locationSubtree(db, locationRow(db, query.location).id)
    : undefined;
  const linked = query.link ? linkedAssets(db) : undefined;
  const watching = query.monitorId ? linkedAssets(db, query.monitorId) : undefined;
  const rows = syncDatabase(db)
    .select()
    .from(assets)
    .where(conditions(db, query))
    .orderBy(asc(sql`lower(${assets.name})`), asc(assets.id))
    .all()
    .filter(
      (row) =>
        (!places || places.has(placement.locationOf(row.id) ?? 0)) &&
        (!query.installation || installationMatches[query.installation](row, placement)) &&
        (!query.warranty || warrantyState(row.warrantyUntil, today) === query.warranty) &&
        (!query.maintenance || reviewState(row.nextReview, today) === query.maintenance) &&
        (!linked || linked.has(row.id) === (query.link === 'linked')) &&
        (!watching || watching.has(row.id)),
    );
  const size = INVENTORY_LIMITS.pageSize;
  const page = Math.min(query.page ?? 1, Math.max(1, Math.ceil(rows.length / size)));
  return {
    items: summaries(context, rows.slice((page - 1) * size, page * size), today),
    total: rows.length,
    page,
    pageSize: size,
  };
}

const same = (a: string, b: string) => a !== '' && a.toLowerCase() === b.toLowerCase();

/** Records sharing an identifier. Flagged for a person to check; nothing is merged. */
export function likelyDuplicates(db: DatabaseSync, row: AssetRow): Asset['duplicates'] {
  return syncDatabase(db)
    .select()
    .from(assets)
    .where(isNull(assets.archivedAt))
    .all()
    .filter((other) => other.id !== row.id)
    .flatMap((other) => {
      const reason = same(row.serial, other.serial)
        ? ('serial' as const)
        : same(row.assetTag, other.assetTag)
          ? ('tag' as const)
          : same(row.model, other.model) &&
              same(row.name, other.name) &&
              row.manufacturer.toLowerCase() === other.manufacturer.toLowerCase()
            ? ('model' as const)
            : null;
      return reason ? [{ uid: other.uid, name: other.name, reason }] : [];
    })
    .slice(0, 5);
}

export function getAsset(db: DatabaseSync, uid: string, today = serverToday()): Asset {
  const row = assetRow(db, uid);
  const [summary] = summaries(viewContext(db), [row], today);
  return {
    ...summary!,
    supplier: row.supplier,
    purchaseDate: row.purchaseDate,
    amount:
      row.amountMinor === null || !row.currency
        ? null
        : fromMinorUnits(row.amountMinor, currencyDigits(row.currency)),
    currency: row.currency,
    notes: row.notes,
    locationNote: row.locationNote,
    specs: storedSpecs(row.specs),
    version: row.version,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    duplicates: likelyDuplicates(db, row),
  };
}

const LIST_LIMIT = 8;

export function inventoryOverview(db: DatabaseSync, today = serverToday()): InventoryOverview {
  const rows = syncDatabase(db).select().from(assets).all();
  const context = viewContext(db);
  const current = rows.filter((row) => row.archivedAt === null);
  // A retired item's dates no longer call for anything.
  const inService = current.filter((row) => row.lifecycle !== 'retired');
  const dated = (pick: (row: AssetRow) => string | null, matches: (row: AssetRow) => boolean) => {
    const found = inService
      .filter((row) => matches(row))
      .sort((a, b) => pick(a)!.localeCompare(pick(b)!));
    return {
      count: found.length,
      items: found
        .slice(0, LIST_LIMIT)
        .map((row) => ({ uid: row.uid, name: row.name, date: pick(row)! })),
    };
  };
  const warranty = (state: string) =>
    dated(
      (row) => row.warrantyUntil,
      (row) => warrantyState(row.warrantyUntil, today) === state,
    );
  const review = (state: string) =>
    dated(
      (row) => row.nextReview,
      (row) => reviewState(row.nextReview, today) === state,
    );
  return {
    equipment: current.filter((row) => row.kind === 'equipment').length,
    components: current.filter((row) => row.kind === 'component').length,
    spares: current.filter((row) => installationMatches.spare(row, context.placement)).length,
    archived: rows.length - current.length,
    expiringWarranties: warranty('expiring'),
    expiredWarranties: warranty('expired'),
    dueReviews: review('due'),
    overdueReviews: review('overdue'),
  };
}
