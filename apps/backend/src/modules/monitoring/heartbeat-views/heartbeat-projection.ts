import type { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';
import type { ServiceStatus } from '../monitor.js';

const rowSchema = z.object({
  id: z.number(),
  enabled: z.number(),
  maintenance: z.number(),
  cause: z.enum(['missed', 'failure', 'runtime']).nullable(),
  completed: z.number(),
  lastAt: z.number().nullable(),
});

/** Public-safe status only: no tokens, messages, execution IDs or schedule configuration. */
export function heartbeatStates(db: DatabaseSync, now: number): Map<number, ServiceStatus> {
  const rows = z.array(rowSchema).parse(
    db
      .prepare(`
    SELECT h.monitor_id AS id, h.enabled AS enabled,
      EXISTS(SELECT 1 FROM service_maintenance m WHERE m.service_id=h.monitor_id AND m.starts_at<=? AND m.ends_at>?) AS maintenance,
      (SELECT c.kind FROM heartbeat_conditions c WHERE c.monitor_id=h.monitor_id AND c.cleared_at IS NULL ORDER BY c.started_at,c.id LIMIT 1) AS cause,
      EXISTS(SELECT 1 FROM heartbeat_occurrences o WHERE o.monitor_id=h.monitor_id AND o.generation=h.generation AND o.satisfied_at IS NOT NULL) AS completed,
      (SELECT MAX(e.received_at) FROM heartbeat_events e WHERE e.monitor_id=h.monitor_id) AS lastAt
    FROM heartbeats h
  `)
      .all(now, now),
  );
  return new Map(rows.map((row) => heartbeatStateEntry(row)));
}

function heartbeatStateEntry(row: z.infer<typeof rowSchema>): [number, ServiceStatus] {
  const cause =
    row.cause === 'missed'
      ? 'heartbeat-missed'
      : row.cause === 'failure'
        ? 'heartbeat-failed'
        : 'heartbeat-runtime';
  const status =
    !row.enabled || row.maintenance
      ? 'unknown'
      : row.cause
        ? 'unavailable'
        : row.completed
          ? 'available'
          : 'unknown';
  const reason = row.maintenance
    ? 'maintenance'
    : row.enabled
      ? row.cause
        ? cause
        : row.completed
          ? 'heartbeat-ok'
          : 'unchecked'
      : 'unchecked';
  return [
    row.id,
    {
      status,
      reason,
      lastAttempt: row.lastAt === null ? null : new Date(row.lastAt).toISOString(),
      httpStatus: null,
      latencyMs: null,
    },
  ];
}

/** A separate, bounded device list keeps older card-only clients compatible. */
export function deviceHeartbeatStates(db: DatabaseSync, now: number) {
  const states = heartbeatStates(db, now);
  const rows = z
    .array(
      z.object({
        id: z.number(),
        name: z.string(),
        serviceId: z.number().nullable(),
        manuallyResolved: z.number(),
      }),
    )
    .parse(
      db
        .prepare(`
    SELECT m.id,m.name,h.service_id AS serviceId,EXISTS(SELECT 1 FROM heartbeat_episodes e WHERE e.monitor_id=m.id
      AND e.ended_at IS NULL AND e.manually_resolved_at IS NOT NULL) AS manuallyResolved
    FROM heartbeats h JOIN monitors m ON m.id=h.monitor_id ORDER BY m.name,m.id LIMIT 201
  `)
        .all(),
    );
  const total = z
    .object({ count: z.number() })
    .parse(db.prepare('SELECT COUNT(*) AS count FROM heartbeats').get()).count;
  return {
    total,
    truncated: total > 200,
    items: rows.slice(0, 200).map((row) => {
      const state = states.get(row.id);
      const item = {
        id: row.id,
        name: row.name,
        status: state?.status ?? 'unknown',
        maintenance: state?.reason === 'maintenance',
        lastCheckedAt: state?.lastAttempt ?? null,
        manuallyResolved: Boolean(row.manuallyResolved),
      };
      return row.serviceId === null ? item : Object.assign(item, { serviceId: row.serviceId });
    }),
  };
}

/** Identities for monitoring widgets; the state is joined separately by the monitor view. */
export function heartbeatMonitorRoster(db: DatabaseSync) {
  return z
    .array(z.object({ id: z.number(), name: z.string(), isPublic: z.number() }))
    .parse(
      db
        .prepare(`
    SELECT m.id,m.name,m.is_public AS isPublic FROM heartbeats h JOIN monitors m ON m.id=h.monitor_id ORDER BY m.id
  `)
        .all(),
    )
    .map((row) => ({
      id: row.id,
      name: row.name,
      isPublic: Boolean(row.isPublic),
      hasCard: false,
      checkType: 'heartbeat',
      checkInterval: null,
      url: null,
      allowPrivate: false,
    }));
}

/** Safe association projection for cards; execution details and credentials never leave here. */
export function heartbeatLinks(db: DatabaseSync, now: number) {
  const states = heartbeatStates(db, now);
  const rows = z
    .array(
      z.object({ id: z.number(), serviceId: z.number(), name: z.string(), enabled: z.number() }),
    )
    .parse(
      db
        .prepare(`SELECT h.monitor_id AS id,h.service_id AS serviceId,m.name,h.enabled
      FROM heartbeats h JOIN monitors m ON m.id=h.monitor_id
      WHERE h.service_id IS NOT NULL ORDER BY m.name,m.id`)
        .all(),
    );
  return rows.map((row) => {
    const state = states.get(row.id);
    const status = row.enabled
      ? state?.reason === 'maintenance'
        ? ('maintenance' as const)
        : state?.status === 'unavailable'
          ? ('failing' as const)
          : state?.status === 'available'
            ? ('healthy' as const)
            : ('waiting' as const)
      : ('disabled' as const);
    return { id: row.id, serviceId: row.serviceId, name: row.name, status };
  });
}
