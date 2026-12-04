import type { DatabaseSync } from 'node:sqlite';
import { and, asc, eq, like, sql } from 'drizzle-orm';
import {
  integrationInstances,
  monitors,
  pages,
  serviceGroups,
  services,
  syncDatabase,
  type SyncDatabase,
} from '@homora/db';

const SAMPLE_ADDRESS = /^(\w+:\/\/)[^:/]+(:\d+\/)$/u;
const sample = (column: typeof services.url | typeof monitors.checkUrl) =>
  sql`${column} GLOB '*://*:18[0-9][0-9][0-9]/'`;

/** Points every sample address (ports 18000-18999) at `host`. */
function rewriteHost(db: SyncDatabase, host: string) {
  for (const row of db
    .select({ id: services.id, value: services.url })
    .from(services)
    .where(sample(services.url))
    .all()) {
    const next = row.value.replace(SAMPLE_ADDRESS, `$1${host}$2`);
    if (next !== row.value)
      db.update(services).set({ url: next }).where(eq(services.id, row.id)).run();
  }
  for (const row of db
    .select({ id: monitors.id, value: monitors.checkUrl })
    .from(monitors)
    .where(sample(monitors.checkUrl))
    .all()) {
    const next = row.value?.replace(SAMPLE_ADDRESS, `$1${host}$2`) ?? null;
    if (next !== row.value)
      db.update(monitors).set({ checkUrl: next }).where(eq(monitors.id, row.id)).run();
  }
}

/** The reads of the development sample data; dev only. */
export function developmentRows(sqlite: DatabaseSync) {
  const db = syncDatabase(sqlite);
  return {
    rewriteHost: (host: string) => rewriteHost(db, host),
    /** Looks a card up by name, since the ids depend on the order the sample data was made in. */
    idOf: (name: string) =>
      db.select({ id: monitors.id }).from(monitors).where(eq(monitors.name, name)).get()?.id,
    connection: (name: string) =>
      db
        .select({ id: integrationInstances.id })
        .from(integrationInstances)
        .where(and(eq(integrationInstances.type, 'proxmox'), eq(integrationInstances.name, name)))
        .get(),
    groupPositions: () =>
      new Map(
        db
          .select({ name: serviceGroups.name, position: serviceGroups.position })
          .from(serviceGroups)
          .all()
          .map((row) => [row.name, row.position]),
      ),
    firstPageId: () =>
      db.select({ id: pages.id }).from(pages).orderBy(asc(pages.position), asc(pages.id)).get()?.id,
    categoryOfPort: (port: number) =>
      db
        .select({ category: services.category })
        .from(services)
        .where(like(services.url, `%:${port}/`))
        .get()?.category,
  };
}
