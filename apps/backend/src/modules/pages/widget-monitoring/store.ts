import type { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';

const id = z.number().int();
const name = z.string();
const count = z.object({ n: id });
const threshold = z.object({ id, threshold: z.number().nullable() });
const savedSignature = z.object({ signature: z.string() }).optional();
const placement = z.object({ id, groupId: id.nullable(), pageId: id.nullable() });
const namedPlacement = z.object({ id, groupName: name.nullable(), pageName: name.nullable() });
const maintenanceRow = z.object({
  id,
  monitorId: id,
  name,
  startsAt: id,
  endsAt: id,
  hasService: id,
});
const incidentRow = z.object({
  id,
  monitorId: id,
  name,
  startedAt: id,
  endedAt: id.nullable(),
  reason: z.string(),
  httpStatus: z.number().nullable(),
  hasService: id,
});

export type NameFilter = { groups: string[]; pages: string[] };

const nameFilter = ({ groups, pages }: NameFilter) => ({
  sql: [
    groups.length > 0 ? `AND g.name IN (${groups.map(() => '?').join(',')})` : '',
    pages.length > 0 ? `AND p.name IN (${pages.map(() => '?').join(',')})` : '',
  ].join(' '),
  args: [...groups, ...pages],
});

/** The reads behind the internal monitoring sources. Rows are validated as they leave SQLite. */
export function createWidgetMonitoringStore(db: DatabaseSync) {
  const names = (table: 'service_groups' | 'pages') =>
    z
      .array(z.object({ name }))
      .parse(db.prepare(`SELECT name FROM ${table}`).all())
      .map((row) => row.name);
  return {
    configVersion: () =>
      z
        .object({ version: id })
        .optional()
        .parse(db.prepare('SELECT version FROM config_version WHERE id=1').get())?.version ?? 0,
    serviceTargets: (): unknown =>
      db
        .prepare(
          `SELECT i.identity AS target,m.name FROM service_identities i JOIN services s ON s.id=i.service_id JOIN monitors m ON m.id=s.id ORDER BY m.name, i.identity`,
        )
        .all(),
    serviceIdOf: (identity: string) =>
      z
        .object({ id })
        .optional()
        .parse(
          db
            .prepare('SELECT service_id AS id FROM service_identities WHERE identity=?')
            .get(identity),
        )?.id,
    degradedThreshold: (serviceId: number) =>
      threshold
        .pick({ threshold: true })
        .optional()
        .parse(
          db
            .prepare(
              'SELECT degraded_latency_ms AS threshold FROM service_monitor_settings WHERE service_id=?',
            )
            .get(serviceId),
        )?.threshold,
    degradedThresholds: () =>
      new Map(
        z
          .array(threshold)
          .parse(
            db
              .prepare(
                'SELECT service_id AS id,degraded_latency_ms AS threshold FROM service_monitor_settings',
              )
              .all(),
          )
          .map((row) => [row.id, row.threshold]),
      ),
    groupNames: () => names('service_groups'),
    pageNames: () => names('pages'),
    /** Where each card is, by name. A card without a group page belongs to the first page. */
    namedPlacements: () =>
      z.array(namedPlacement).parse(
        db
          .prepare(`SELECT s.id, g.name AS groupName, p.name AS pageName
            FROM services s LEFT JOIN service_groups g ON g.name=s.category
            LEFT JOIN pages p ON p.id=COALESCE(g.page_id, (SELECT id FROM pages ORDER BY position, id LIMIT 1))`)
          .all(),
      ),
    placements: () =>
      z.array(placement).parse(
        db
          .prepare(`SELECT s.id, g.id AS groupId,
            COALESCE(g.page_id, (SELECT id FROM pages ORDER BY position, id LIMIT 1)) AS pageId
            FROM services s LEFT JOIN service_groups g ON g.name = s.category`)
          .all(),
      ),
    observationSignatures: () => {
      const saved = db.prepare('SELECT signature FROM service_observations WHERE service_id=?');
      return (serviceId: number) => savedSignature.parse(saved.get(serviceId))?.signature;
    },
    isService: (monitorId: number) =>
      db.prepare('SELECT 1 FROM services WHERE id=?').get(monitorId) !== undefined,
    serviceIds: () =>
      new Set(
        z
          .array(z.object({ id }))
          .parse(db.prepare('SELECT id FROM services').all())
          .map((row) => row.id),
      ),
    /** Windows that overlap `[now, until]`, running ones first. */
    maintenance(filter: NameFilter, now: number, until: number, limit: number) {
      const { sql, args } = nameFilter(filter);
      const where = `FROM service_maintenance w JOIN monitors m ON m.id=w.service_id
        LEFT JOIN services s ON s.id=m.id LEFT JOIN service_groups g ON g.name=s.category
        LEFT JOIN pages p ON s.id IS NOT NULL AND p.id=COALESCE(g.page_id, (SELECT id FROM pages ORDER BY position,id LIMIT 1))
        WHERE w.ends_at>? AND w.starts_at<? ${sql}`;
      const bounds = [now, until, ...args];
      const total = count.parse(db.prepare(`SELECT COUNT(*) AS n ${where}`).get(...bounds)).n;
      const rows = z.array(maintenanceRow).parse(
        db
          .prepare(`SELECT w.id,w.service_id AS monitorId,m.name,w.starts_at AS startsAt,
            w.ends_at AS endsAt,s.id IS NOT NULL AS hasService ${where}
            ORDER BY (w.starts_at>?), w.starts_at, w.id LIMIT ?`)
          .all(...bounds, now, limit),
      );
      return { total, rows };
    },
    /** Incidents open or closed since `since` that lasted at least `minimumMs`, open ones first. */
    incidents(filter: NameFilter, since: number, now: number, minimumMs: number, limit: number) {
      const { sql, args } = nameFilter(filter);
      return z
        .array(incidentRow)
        .parse(
          db
            .prepare(
              `SELECT i.id, i.service_id AS monitorId, m.name, i.started_at AS startedAt, i.ended_at AS endedAt, i.reason, i.http_status AS httpStatus, s.id IS NOT NULL AS hasService FROM service_incidents i JOIN monitors m ON m.id=i.service_id LEFT JOIN services s ON s.id=m.id LEFT JOIN service_groups g ON g.name=s.category LEFT JOIN pages p ON p.id=g.page_id WHERE (i.ended_at IS NULL OR i.ended_at>=?) AND i.started_at<=? AND COALESCE(i.ended_at, ?)-i.started_at>=? ${sql} ORDER BY i.ended_at IS NOT NULL, i.started_at DESC,i.id DESC LIMIT ?`,
            )
            .all(since, now, now, minimumMs, ...args, limit),
        );
    },
  };
}
