/**
 * Monitors are bound only when name and address both match one card. A probe has no address, so it
 * is never bound by its name alone; external sources are connected again by a person.
 */
import type { DatabaseSync } from 'node:sqlite';
import type { InventorySection } from '@homora/contracts';
import { inventoryMonitorLinks, monitors, services, syncDatabase } from '@homora/db';
import { and, eq } from 'drizzle-orm';
import { assetRow } from '../lookups.js';
import { attempt, local, notice, type ImportContext } from '../transfer-context.js';

/** Services the same file is about to add, so a preview does not report them as missing. */
export type IncomingMonitor = { name: string; url?: string };
type MonitorRef = { name: string; url: string | null };

export function findMonitor(db: DatabaseSync, ref: MonitorRef) {
  if (!ref.url) return null;
  const found = syncDatabase(db)
    .select({ id: monitors.id })
    .from(monitors)
    .innerJoin(services, eq(services.id, monitors.id))
    .where(and(eq(monitors.name, ref.name), eq(services.url, ref.url)))
    .all();
  return found.length === 1 ? found[0]!.id : null;
}

export const isIncoming = (incoming: readonly IncomingMonitor[], ref: MonitorRef) =>
  incoming.some((item) => item.name === ref.name && item.url === ref.url);

export function writeMonitorLinks(
  context: ImportContext,
  section: InventorySection,
  incoming: readonly IncomingMonitor[],
) {
  for (const { assetUid, monitor, primary } of section.monitors) {
    if (!context.fresh.has(assetUid)) continue;
    const monitorId = findMonitor(context.db, monitor);
    if (monitorId === null) {
      // A preview runs before the file's own services exist; applying will bind them.
      if (isIncoming(incoming, monitor)) context.added += 1;
      else notice(context, 'monitor-missing', monitor.name);
      continue;
    }
    // A file keeps no dates, so what it brings is recorded from the import on.
    const now = Date.now();
    attempt(context, monitor.name, () =>
      syncDatabase(context.db)
        .insert(inventoryMonitorLinks)
        .values({
          assetId: assetRow(context.db, local(context, assetUid)).id,
          monitorId,
          isPrimary: primary,
          linkedAt: now,
          primarySince: primary ? now : null,
        })
        .run(),
    );
  }
  for (const source of section.sources)
    if (context.fresh.has(source.assetUid)) notice(context, 'source-reconnect', source.label);
}
