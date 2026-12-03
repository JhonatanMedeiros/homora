import type { DatabaseSync } from 'node:sqlite';
import type { Service } from '@homora/shared';

/**
 * A row as SQLite hands it over: booleans arrive as 0/1 integers, so `allowPrivate` and
 * `checkInsecure` are not booleans yet, whatever the type system is told.
 */
export type MonitoringService = Omit<Service, 'url'> & {
  url: string | null;
  /** The remote agent whose reports feed this monitor; Homora never probes it (ADR 0045). */
  agentSourceId?: string | null;
};

type MonitoringRow = Omit<MonitoringService, 'allowPrivate' | 'checkInsecure'> & {
  allowPrivate: boolean | number | null;
  checkInsecure: boolean | number | null;
};

const SELECT_TARGETS = `SELECT t.id,t.name,t.link_url AS url,t.allow_private AS allowPrivate,t.check_insecure AS checkInsecure,
  t.check_type AS checkType,t.check_interval AS checkInterval,t.expected_status AS expectedStatus,
  t.check_path AS checkPath,t.check_url AS checkUrl,t.check_match AS checkMatch,a.source_id AS agentSourceId
  FROM monitor_targets t LEFT JOIN agent_monitors a ON a.monitor_id=t.id ORDER BY t.id`;

/**
 * The engine compares `allowPrivate === true`. Casting the raw row to `Service` hides the 0/1
 * and makes every private destination fail as `destination-blocked`, so the conversion happens
 * here, at the boundary, and never by trusting the cast.
 */
export const toMonitoringService = (row: MonitoringRow): MonitoringService => ({
  ...row,
  allowPrivate: Boolean(row.allowPrivate),
  checkInsecure: Boolean(row.checkInsecure),
});

/** Every target the engine may check — card or probe — with the flags already coerced. */
export function createMonitoringSource(sqlite: DatabaseSync) {
  const list = (): MonitoringService[] =>
    (sqlite.prepare(SELECT_TARGETS).all() as unknown as MonitoringRow[]).map(toMonitoringService);
  return { list };
}
