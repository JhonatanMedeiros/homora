/**
 * The inventory as agents read it: an opaque reference, name, category, manufacturer, model,
 * lifecycle, what is installed in what and, with the monitoring scope, availability. Locations,
 * addresses, serials, tags, suppliers, money, notes and specifications are never selected.
 */
import type { DatabaseSync } from 'node:sqlite';
import { and, count, eq, isNull, or, sql, type AnyColumn } from 'drizzle-orm';
import {
  inventoryAssets,
  inventoryCategories,
  inventoryInstallations,
  inventoryMonitorLinks,
  syncDatabase,
} from '@homora/db';
import { INVENTORY_LIMITS, type AssetKind, type AssetLifecycle } from '@homora/shared';
import { agentVisible, monitorScope } from './agent-access.js';
import { listCategories } from './places/index.js';
import { InventoryError } from './errors.js';

const assets = inventoryAssets;
const installs = inventoryInstallations;

export type AgentAvailability = {
  /** Whether the agent holds a scope now. */
  allowed: (scope: string) => boolean;
  /** The live status of each monitor. */
  states: () => ReadonlyMap<number, string>;
};

export type AgentFilters = {
  query?: string;
  kind?: AssetKind;
  categoryRef?: string;
  lifecycle?: AssetLifecycle;
  page?: number;
};

const columns = {
  id: assets.id,
  ref: assets.uid,
  kind: assets.kind,
  name: assets.name,
  manufacturer: assets.manufacturer,
  model: assets.model,
  lifecycle: assets.lifecycle,
  categoryRef: inventoryCategories.uid,
  categoryName: inventoryCategories.name,
  categoryKey: inventoryCategories.key,
};

const selection = (db: DatabaseSync) =>
  syncDatabase(db)
    .select(columns)
    .from(assets)
    .innerJoin(inventoryCategories, eq(inventoryCategories.id, assets.categoryId));

type Row = ReturnType<ReturnType<typeof selection>['all']>[number];

const summary = ({ id: _id, categoryRef, categoryName, categoryKey, ...row }: Row) => ({
  ...row,
  category: { ref: categoryRef, name: categoryName, key: categoryKey },
});

/** Only the fields an agent may read can be searched, so a filter reveals nothing else. */
function matching(filters: AgentFilters, visibleToAgents: ReturnType<typeof agentVisible>) {
  const text = filters.query?.trim().toLocaleLowerCase('en');
  const contains = (column: AnyColumn) => sql`instr(lower(${column}), ${text}) > 0`;
  return and(
    isNull(assets.archivedAt),
    visibleToAgents,
    text
      ? or(contains(assets.name), contains(assets.manufacturer), contains(assets.model))
      : undefined,
    filters.kind ? eq(assets.kind, filters.kind) : undefined,
    filters.lifecycle ? eq(assets.lifecycle, filters.lifecycle) : undefined,
    filters.categoryRef ? eq(inventoryCategories.uid, filters.categoryRef) : undefined,
  );
}

/** The other side of each installation in progress, by reference and name. */
function related(db: DatabaseSync, assetId: number) {
  const store = syncDatabase(db);
  const party = { ref: assets.uid, name: assets.name };
  const current = isNull(installs.removedOn);
  const visible = and(isNull(assets.archivedAt), agentVisible(db));
  return {
    installedIn:
      store
        .select(party)
        .from(installs)
        .innerJoin(assets, eq(assets.id, installs.hostId))
        .where(and(eq(installs.componentId, assetId), current, visible))
        .get() ?? null,
    parts: store
      .select(party)
      .from(installs)
      .innerJoin(assets, eq(assets.id, installs.componentId))
      .where(and(eq(installs.hostId, assetId), current, visible))
      .all(),
  };
}

/** Absent both when nothing watches the record and when the agent may not see what does. */
function availability(db: DatabaseSync, assetId: number, access: AgentAvailability) {
  const link = syncDatabase(db)
    .select({ monitorId: inventoryMonitorLinks.monitorId })
    .from(inventoryMonitorLinks)
    .where(
      and(eq(inventoryMonitorLinks.assetId, assetId), eq(inventoryMonitorLinks.isPrimary, true)),
    )
    .get();
  if (!link) return {};
  const scope = monitorScope(db, link.monitorId);
  if (!scope || !access.allowed(scope)) return {};
  return { availability: access.states().get(link.monitorId) ?? 'unknown' };
}

export function agentInventory(db: DatabaseSync, access: AgentAvailability) {
  return {
    categories: () =>
      listCategories(db).map(({ uid, key, name, kind }) => ({ ref: uid, key, name, kind })),
    list(filters: AgentFilters) {
      const page = filters.page ?? 1;
      const where = matching(filters, agentVisible(db));
      const total =
        syncDatabase(db)
          .select({ n: count() })
          .from(assets)
          .innerJoin(inventoryCategories, eq(inventoryCategories.id, assets.categoryId))
          .where(where)
          .get()?.n ?? 0;
      const rows = selection(db)
        .where(where)
        .orderBy(assets.name, assets.id)
        .limit(INVENTORY_LIMITS.pageSize)
        .offset((page - 1) * INVENTORY_LIMITS.pageSize)
        .all();
      return {
        total,
        page,
        items: rows.map((row) => Object.assign(summary(row), availability(db, row.id, access))),
      };
    },
    get(ref: string) {
      const row = selection(db)
        .where(and(eq(assets.uid, ref), isNull(assets.archivedAt), agentVisible(db)))
        .get();
      if (!row) throw new InventoryError('inventory-not-found');
      return Object.assign(summary(row), related(db, row.id), availability(db, row.id, access));
    },
  };
}
