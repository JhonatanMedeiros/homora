import type { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';
import type { IncidentTransition, MeasurementTransition } from '../../monitoring/index.js';

const inboxRow = z
  .object({
    id: z.number(),
    serviceId: z.number().nullable(),
    incidentId: z.number().nullable(),
    kind: z.enum([
      'down',
      'up',
      'measurement-down',
      'measurement-up',
      'auto-approved',
      'capacity-normal',
      'capacity-attention',
      'capacity-critical',
    ]),
    serviceName: z.string(),
    confirmedAt: z.number(),
    startedAt: z.number(),
    endedAt: z.number().nullable(),
    reason: z.string().nullable(),
    httpStatus: z.number().nullable(),
    readAt: z.number().nullable(),
    proposalId: z.string().nullable(),
    probe: z.number(),
  })
  .strict();
const countRow = z.object({ count: z.number() }).strict();

const RETENTION_MS = 90 * 24 * 60 * 60_000;
const MAX_ITEMS = 10_000;

/** The caller records transitions inside the incident transaction. */
export function createInbox(db: DatabaseSync) {
  function prune(now = Date.now()) {
    db.prepare('DELETE FROM inbox_notifications WHERE confirmed_at < ?').run(now - RETENTION_MS);
    db.prepare(
      `DELETE FROM inbox_notifications WHERE id IN (
      SELECT id FROM inbox_notifications ORDER BY confirmed_at DESC, id DESC LIMIT -1 OFFSET ?
    )`,
    ).run(MAX_ITEMS);
  }
  return {
    prune,
    record(event: IncidentTransition) {
      const inserted = db
        .prepare(
          `INSERT OR IGNORE INTO inbox_notifications
        (service_id, incident_id, kind, service_name, confirmed_at, started_at, ended_at, reason, http_status)
        SELECT monitors.id, ?, ?, monitors.name, ?, ?, ?, ?, ? FROM monitors WHERE monitors.id = ?`,
        )
        .run(
          event.incidentId,
          event.kind,
          event.confirmedAt,
          event.startedAt,
          event.endedAt,
          event.reason,
          event.httpStatus,
          event.serviceId,
        );
      if (inserted.changes) prune();
    },
    /**
     * One entry for a measurement failure, not one per monitor; it has no service. The name is the
     * remote agent that measures, or empty for Homora itself.
     */
    recordMeasurement(event: MeasurementTransition) {
      db.prepare(
        `INSERT INTO inbox_notifications
        (service_id, incident_id, kind, service_name, confirmed_at, started_at, ended_at, reason, http_status)
        VALUES (NULL, NULL, ?, ?, ?, ?, ?, ?, NULL)`,
      ).run(
        event.kind === 'down' ? 'measurement-down' : 'measurement-up',
        event.agentName ?? '',
        event.at,
        event.incident.startedAt,
        event.incident.endedAt,
        event.incident.reason,
      );
      prune();
    },
    list(limit: number, before?: number) {
      const rows = db
        .prepare(
          `SELECT n.id, n.service_id AS serviceId, n.incident_id AS incidentId,
        n.kind, n.service_name AS serviceName, n.confirmed_at AS confirmedAt, n.started_at AS startedAt,
        n.ended_at AS endedAt, n.reason, n.http_status AS httpStatus, n.read_at AS readAt,
        n.proposal_id AS proposalId,
        (n.service_id IS NOT NULL AND services.id IS NULL) AS probe
        FROM inbox_notifications n LEFT JOIN services ON services.id = n.service_id
        WHERE (? IS NULL OR (n.confirmed_at, n.id) <
          (SELECT confirmed_at, id FROM inbox_notifications WHERE id = ?))
        ORDER BY n.confirmed_at DESC, n.id DESC LIMIT ?`,
        )
        .all(before ?? null, before ?? null, limit + 1);
      const parsed = z.array(inboxRow).parse(rows);
      const items = parsed.slice(0, limit).map((row) => {
        const item: Omit<typeof row, 'probe'> & { probe: boolean } = Object.assign({}, row, {
          probe: Boolean(row.probe),
        });
        return item;
      });
      return {
        items,
        nextBefore: parsed.length > limit ? (items.at(-1)?.id ?? null) : null,
        unread: countRow.parse(
          db
            .prepare('SELECT count(*) AS count FROM inbox_notifications WHERE read_at IS NULL')
            .get(),
        ).count,
      };
    },
    read(id: number) {
      return (
        db
          .prepare('UPDATE inbox_notifications SET read_at = COALESCE(read_at, ?) WHERE id = ?')
          .run(Date.now(), id).changes > 0
      );
    },
    readAll() {
      db.prepare('UPDATE inbox_notifications SET read_at = ? WHERE read_at IS NULL').run(
        Date.now(),
      );
    },
  };
}
