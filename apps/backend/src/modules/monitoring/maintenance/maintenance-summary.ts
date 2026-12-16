import type { DatabaseSync } from 'node:sqlite';
import { and, eq, gte } from 'drizzle-orm';
import { serviceMaintenance, syncDatabase } from '@homora/db';
import { CHECK_INTERVAL_DEFAULT, periodicEvidenceFreshness } from '@homora/shared';
import { createObservationStore } from '../observations.js';
import { createMonitoringSource } from '../service-source.js';

/** A window of the service that ended at most 30 days ago, or has not ended. */
function recentWindow(db: DatabaseSync, serviceId: number, windowId: number, now: number) {
  return syncDatabase(db)
    .select({ endsAt: serviceMaintenance.endsAt })
    .from(serviceMaintenance)
    .where(
      and(
        eq(serviceMaintenance.id, windowId),
        eq(serviceMaintenance.serviceId, serviceId),
        gte(serviceMaintenance.endsAt, now - 30 * 86_400_000),
      ),
    )
    .get();
}

/** A current observation after a finished window, never a claim of recovery or cause. */
export function maintenanceSummary(
  db: DatabaseSync,
  serviceId: number,
  windowId: number,
  now = Date.now(),
) {
  const window = recentWindow(db, serviceId, windowId, now);
  if (!window) return null;
  const evaluatedAt = new Date(now).toISOString();
  if (window.endsAt > now) return { state: 'pending' as const, evaluatedAt, observedAt: null };
  const target = createMonitoringSource(db)
    .list()
    .find((item) => item.id === serviceId);
  const observation = createObservationStore(db)
    .list(now)
    .find((item) => item.id === serviceId);
  const at = observation?.lastAttempt ? Date.parse(observation.lastAttempt) : null;
  const fresh = periodicEvidenceFreshness({
    observedAt: at,
    evaluatedAt: now,
    intervalSeconds: target?.checkInterval ?? CHECK_INTERVAL_DEFAULT,
    usable: !!target && !!observation,
  });
  if (
    fresh !== 'fresh' ||
    at === null ||
    at < window.endsAt ||
    observation?.status === 'unknown' ||
    !observation ||
    ['maintenance', 'unchecked', 'destination-blocked'].includes(observation.reason)
  )
    return { state: 'insufficient' as const, evaluatedAt, observedAt: null };
  return {
    state: observation.status,
    evaluatedAt,
    observedAt: observation.lastAttempt,
    validUntil: new Date(
      at + (target?.checkInterval ?? CHECK_INTERVAL_DEFAULT) * 2_000,
    ).toISOString(),
  };
}
