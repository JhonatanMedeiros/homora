import type { DatabaseSync } from 'node:sqlite';
import { asc, eq, isNotNull, max, type SQL } from 'drizzle-orm';
import {
  appSettings,
  configVersion,
  integrationInstances,
  monitors,
  pages,
  services,
  syncDatabase,
  type SyncDatabase,
} from '@homora/db';
import { isCheckType, type HostLink } from '@homora/shared';
import { bumpConfigVersion, readConfigVersion } from '../../core/config-version.js';
import type { ServiceRow } from './service-card-configuration.js';

const NEW_SERVICES_PRIVATE_KEY = 'new_services_allow_private';

/** A card is a `services` row and the monitor with the same id (the `service_cards` view). */
const cardQuery = (db: SyncDatabase) =>
  db
    .select({
      id: services.id,
      name: monitors.name,
      url: services.url,
      alias: services.alias,
      category: services.category,
      description: services.description,
      icon: services.icon,
      position: services.position,
      allowPrivate: monitors.allowPrivate,
      checkInsecure: monitors.checkInsecure,
      checkType: monitors.checkType,
      checkInterval: monitors.checkInterval,
      expectedStatus: monitors.expectedStatus,
      checkPath: monitors.checkPath,
      checkUrl: monitors.checkUrl,
      checkMatch: monitors.checkMatch,
      openTarget: services.openTarget,
    })
    .from(services)
    .innerJoin(monitors, eq(monitors.id, services.id));
type CardSelection = ReturnType<ReturnType<typeof cardQuery>['all']>[number];

// Keys keep the view's order and its 0/1 flags: the configuration hash stored with each proposal
// is computed from these rows.
const toRow = (row: CardSelection): ServiceRow => ({
  id: row.id,
  name: row.name,
  url: row.url,
  alias: row.alias,
  category: row.category,
  description: row.description,
  icon: row.icon,
  position: row.position,
  allowPrivate: row.allowPrivate ? 1 : 0,
  checkInsecure: row.checkInsecure ? 1 : 0,
  checkType: isCheckType(row.checkType) ? row.checkType : 'http',
  checkInterval: row.checkInterval,
  expectedStatus: row.expectedStatus,
  checkPath: row.checkPath,
  checkUrl: row.checkUrl,
  checkMatch: row.checkMatch,
  openTarget: row.openTarget === 'same-tab' ? 'same-tab' : 'new-tab',
});

const ordering: Record<'display' | 'id', SQL[]> = {
  display: [asc(services.category), asc(services.position), asc(monitors.name)],
  id: [asc(services.id)],
};

function cardReads(db: SyncDatabase) {
  return {
    list: (order: 'display' | 'id' = 'display') =>
      cardQuery(db)
        .orderBy(...ordering[order])
        .all()
        .map((row) => toRow(row)),
    find: (id: number) => {
      const row = cardQuery(db).where(eq(services.id, id)).get();
      return row ? toRow(row) : undefined;
    },
    nextPosition: (category: string) => {
      const row = db
        .select({ position: max(services.position) })
        .from(services)
        .where(eq(services.category, category))
        .get();
      return (row?.position ?? -1) + 1;
    },
    findAlias: (alias: string) =>
      db.select({ url: services.url }).from(services).where(eq(services.alias, alias)).get(),
  };
}

/** Which guest each card runs on, or that it runs on none ("external"). */
function hostQueries(db: SyncDatabase) {
  return {
    hostRows: () =>
      db
        .select({
          id: services.id,
          connectionId: services.hostConnectionId,
          node: services.hostNode,
          vmid: services.hostVmid,
          type: services.hostType,
        })
        .from(services)
        .where(isNotNull(services.hostConnectionId))
        .all(),
    externalIds: () =>
      new Set(
        db
          .select({ id: services.id })
          .from(services)
          .where(eq(services.hostExternal, true))
          .all()
          .map((row) => row.id),
      ),
    connectionType: (id: number) =>
      db
        .select({ type: integrationInstances.type })
        .from(integrationInstances)
        .where(eq(integrationInstances.id, id))
        .get()?.type,
    /** A link clears "external". */
    writeHost: (id: number, host: HostLink | null) => {
      db.update(services)
        .set({
          hostConnectionId: host?.connectionId ?? null,
          hostNode: host?.node ?? null,
          hostVmid: host?.vmid ?? null,
          hostType: host?.type ?? null,
          ...(host ? { hostExternal: false } : {}),
        })
        .where(eq(services.id, id))
        .run();
    },
    writeExternal: (id: number, external: boolean) => {
      db.update(services).set({ hostExternal: external }).where(eq(services.id, id)).run();
    },
  };
}

function settingQueries(sqlite: DatabaseSync, db: SyncDatabase) {
  return {
    listPages: () =>
      db
        .select({ id: pages.id, name: pages.name })
        .from(pages)
        .orderBy(asc(pages.position), asc(pages.id))
        .all(),
    pageExists: (id: number) =>
      Boolean(db.select({ id: pages.id }).from(pages).where(eq(pages.id, id)).get()),
    newServicesAllowPrivate: () =>
      db
        .select({ value: appSettings.value })
        .from(appSettings)
        .where(eq(appSettings.key, NEW_SERVICES_PRIVATE_KEY))
        .get()?.value === 'true',
    setNewServicesAllowPrivate: (value: boolean) => {
      db.insert(appSettings)
        .values({ key: NEW_SERVICES_PRIVATE_KEY, value: String(value) })
        .onConflictDoUpdate({ target: appSettings.key, set: { value: String(value) } })
        .run();
    },
    /** Creates the configuration version on first start. */
    ensureVersion: () => {
      db.insert(configVersion).values({ id: 1, version: 1 }).onConflictDoNothing().run();
    },
    version: () => readConfigVersion(sqlite),
    bumpVersion: () => bumpConfigVersion(sqlite),
  };
}

/** The rows behind service cards, their hosts and the settings the card editor reads. */
export function createServiceStore(sqlite: DatabaseSync) {
  const db = syncDatabase(sqlite);
  return { ...cardReads(db), ...hostQueries(db), ...settingQueries(sqlite, db) };
}
