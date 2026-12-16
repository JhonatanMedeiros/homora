import type { DatabaseSync } from 'node:sqlite';
import { and, asc, eq, ne } from 'drizzle-orm';
import { agentMonitors, monitors, services, syncDatabase } from '@homora/db';
import { isCheckType, type Service } from '@homora/shared';

/** What the engine checks: the monitor's settings, and the card's address when it has one. */
export type MonitoringService = Pick<
  Service,
  | 'id'
  | 'name'
  | 'allowPrivate'
  | 'checkInsecure'
  | 'checkType'
  | 'checkInterval'
  | 'expectedStatus'
  | 'checkPath'
  | 'checkUrl'
  | 'checkMatch'
> & {
  url: string | null;
  /** The remote agent whose reports feed this monitor; Homora never probes it (ADR 0045). */
  agentSourceId?: string | null;
  /** Probe marked as a connectivity reference (ADR 0056). Missing means no. */
  connectivityReference?: boolean;
};

type MonitoringRow = Omit<MonitoringService, 'allowPrivate' | 'checkInsecure'> & {
  allowPrivate: boolean | number | null;
  checkInsecure: boolean | number | null;
};

/**
 * The engine compares `allowPrivate === true`. A raw SQLite row holds 0/1, which would make every
 * private destination fail as `destination-blocked`, so flags are coerced here, at the boundary.
 */
export const toMonitoringService = (row: MonitoringRow): MonitoringService => ({
  ...row,
  allowPrivate: Boolean(row.allowPrivate),
  checkInsecure: Boolean(row.checkInsecure),
  connectivityReference: Boolean(row.connectivityReference),
});

/** Every monitor (card or probe) with its card's address, as the `monitor_targets` view reads it. */
export function monitoringTargets(sqlite: DatabaseSync, id?: number): MonitoringService[] {
  return syncDatabase(sqlite)
    .select({
      id: monitors.id,
      name: monitors.name,
      url: services.url,
      allowPrivate: monitors.allowPrivate,
      checkInsecure: monitors.checkInsecure,
      checkType: monitors.checkType,
      checkInterval: monitors.checkInterval,
      expectedStatus: monitors.expectedStatus,
      checkPath: monitors.checkPath,
      checkUrl: monitors.checkUrl,
      checkMatch: monitors.checkMatch,
      agentSourceId: agentMonitors.sourceId,
      connectivityReference: monitors.connectivityReference,
    })
    .from(monitors)
    .leftJoin(services, eq(services.id, monitors.id))
    .leftJoin(agentMonitors, eq(agentMonitors.monitorId, monitors.id))
    .where(
      and(ne(monitors.checkType, 'heartbeat'), id === undefined ? undefined : eq(monitors.id, id)),
    )
    .orderBy(asc(monitors.id))
    .all()
    .map((row) =>
      Object.assign(row, {
        checkType: isCheckType(row.checkType) ? row.checkType : ('http' as const),
      }),
    );
}

/** Every target the engine may check — card or probe — with the flags already coerced. */
export function createMonitoringSource(sqlite: DatabaseSync) {
  return { list: () => monitoringTargets(sqlite) };
}
