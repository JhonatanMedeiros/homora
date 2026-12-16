import type { CoverageItem } from '@homora/contracts';
import type { DatabaseSync } from 'node:sqlite';
import { services as serviceTable, syncDatabase } from '@homora/db';
import { CHECK_INTERVAL_DEFAULT, periodicEvidenceFreshness } from '@homora/shared';
import { createMonitoringSource } from '../service-source.js';
import { createObservationStore } from '../observations.js';
import { deviceHeartbeatStates } from '../heartbeat-views/index.js';

const cardIds = (db: DatabaseSync) =>
  new Set(
    syncDatabase(db)
      .select({ id: serviceTable.id })
      .from(serviceTable)
      .all()
      .map((row) => row.id),
  );

/** Assess only facts supported by the current monitor configuration and observation. */
export function monitoringCoverage(db: DatabaseSync, now = Date.now()) {
  const targets = createMonitoringSource(db).list();
  const observations = new Map(
    createObservationStore(db)
      .list(now)
      .map((item) => [item.id, item]),
  );
  const services = cardIds(db);
  const items = targets.flatMap((target) => {
    const observation = observations.get(target.id);
    const observedAt = observation?.lastAttempt ?? null;
    const freshness = periodicEvidenceFreshness({
      observedAt: observedAt ? Date.parse(observedAt) : null,
      evaluatedAt: now,
      intervalSeconds: target.checkInterval ?? CHECK_INTERVAL_DEFAULT,
      usable: !!observation,
    });
    const reason: CoverageItem['reason'] | null =
      !target.checkUrl && !target.url
        ? 'missing-target'
        : freshness === 'stale'
          ? 'stale'
          : freshness !== 'fresh' || observation?.reason === 'unchecked'
            ? 'unknown'
            : observation?.reason === 'destination-blocked'
              ? 'blocked'
              : observation?.reason === 'maintenance'
                ? 'maintenance'
                : null;
    if (!reason) return [];
    const isService = services.has(target.id);
    return [
      {
        id: target.id,
        kind: isService ? ('service' as const) : ('probe' as const),
        reason,
        observedAt: reason === 'missing-target' ? null : observedAt,
        link: isService ? `/manage/services/${target.id}/edit` : '/manage/probes',
      },
    ];
  });
  const heartbeats = passiveHeartbeatCoverage(db, now);
  const all = [...items, ...heartbeats.items];
  return {
    evaluatedAt: new Date(now).toISOString(),
    total: targets.length + heartbeats.total,
    truncated: all.length > 100 || heartbeats.truncated,
    items: all.slice(0, 100),
  };
}

function passiveHeartbeatCoverage(db: DatabaseSync, now: number) {
  const heartbeats = deviceHeartbeatStates(db, now);
  const items = heartbeats.items.flatMap((heartbeat) => {
    const reason = heartbeat.maintenance
      ? ('maintenance' as const)
      : heartbeat.status === 'unknown'
        ? ('unknown' as const)
        : null;
    return reason
      ? [
          {
            id: heartbeat.id,
            kind: 'probe' as const,
            reason,
            observedAt: heartbeat.lastCheckedAt,
            link: '/manage/heartbeats',
          },
        ]
      : [];
  });
  return { ...heartbeats, items };
}
