import { createHash } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';
import {
  AGENT_CHECK_REASONS,
  AGENT_CHECKS_MAX,
  AGENT_CHECKS_VERSION,
  AGENT_CLOCK_SKEW_MS,
  AGENT_LATENCY_MAX_MS,
  CHECK_INTERVAL_MAX,
  CHECK_INTERVAL_MIN,
  CHECK_TYPES,
  PROBE_NAME_MAX,
  isAgentCheckKey,
  type AgentCheckReason,
} from '@homora/shared';
import { hasControlChars } from '@homora/utils';
import type { AgentMeasurer, AgentReading } from '../monitoring/index.js';
import { PUSH_FRESHNESS_MS } from './push.js';

/**
 * Checks remote agents run from their own networks (ADR 0045). Agents report what they run and
 * their newest results with their source token; a reported check becomes a monitor only when a
 * person accepts it. Everything an agent sends is untrusted: strictly validated, all or nothing.
 */

const key = z.string().refine(isAgentCheckKey);
const reasons = Object.keys(AGENT_CHECK_REASONS) as [AgentCheckReason, ...AgentCheckReason[]];
export const agentChecksReportSchema = z
  .object({
    version: z.literal(AGENT_CHECKS_VERSION),
    checks: z
      .array(
        z
          .object({
            key,
            name: z
              .string()
              .trim()
              .min(1)
              .max(PROBE_NAME_MAX)
              .refine((name) => !hasControlChars(name)),
            type: z.enum(CHECK_TYPES),
            interval: z.number().int().min(CHECK_INTERVAL_MIN).max(CHECK_INTERVAL_MAX),
          })
          .strict(),
      )
      .max(AGENT_CHECKS_MAX),
    results: z
      .array(
        z
          .object({
            key,
            at: z.number().int().positive().safe(),
            reason: z.enum(reasons),
            latencyMs: z.number().int().min(0).max(AGENT_LATENCY_MAX_MS).nullable(),
            httpStatus: z.number().int().min(100).max(599).optional(),
            certExpiresAt: z.number().int().positive().safe().optional(),
          })
          .strict(),
      )
      .max(AGENT_CHECKS_MAX),
  })
  .strict();

type Actor = { id: string; ipAddress: string };

const checkRow = z.object({
  key: z.string(),
  name: z.string(),
  type: z.enum(CHECK_TYPES),
  interval: z.number(),
  reported: z.number(),
  reason: z.enum(reasons).nullable(),
  latencyMs: z.number().nullable(),
  httpStatus: z.number().nullable(),
  certExpiresAt: z.number().nullable(),
  receivedAt: z.number().nullable(),
  monitorId: z.number().nullable(),
});
const readingRow = z.object({
  monitorId: z.number(),
  name: z.string(),
  sourceId: z.string(),
  sourceName: z.string(),
  revoked: z.number(),
  checksReceivedAt: z.number().nullable(),
  reported: z.number().nullable(),
  interval: z.number().nullable(),
  reason: z.enum(reasons).nullable(),
  latencyMs: z.number().nullable(),
  httpStatus: z.number().nullable(),
  certExpiresAt: z.number().nullable(),
  receivedAt: z.number().nullable(),
});

const digest = (token: string) => createHash('sha256').update(token).digest('hex');
const transaction = <T>(sqlite: DatabaseSync, run: () => T): T => {
  sqlite.exec('BEGIN IMMEDIATE');
  try {
    const result = run();
    sqlite.exec('COMMIT');
    return result;
  } catch (error) {
    sqlite.exec('ROLLBACK');
    throw error;
  }
};

/** A check that has not produced a result for this long, while its agent still reports, is stale. */
export const checkStaleAfterMs = (intervalSeconds: number) =>
  2 * intervalSeconds * 1000 + PUSH_FRESHNESS_MS;

export function createAgentChecks(sqlite: DatabaseSync, now: () => number = Date.now) {
  // Homora being down is not the agents being silent: they get a full window after a start.
  const startedAt = now();
  const isSilent = (checksReceivedAt: number | null, at: number) =>
    at - Math.max(checksReceivedAt ?? 0, startedAt) > PUSH_FRESHNESS_MS;

  return {
    /** `POST /docker-push/checks`: replaces the catalogue and keeps the newest result per key. */
    ingest(token: string, input: unknown) {
      if (!/^[a-f0-9]{64}$/.test(token)) return 'unauthorized' as const;
      const source = sqlite
        .prepare('SELECT id FROM docker_push_sources WHERE token_hash=? AND revoked=0')
        .get(digest(token));
      const sourceId = z.object({ id: z.string() }).safeParse(source);
      if (!sourceId.success) return 'unauthorized' as const;
      const parsed = agentChecksReportSchema.safeParse(input);
      if (!parsed.success) return 'invalid' as const;
      const { checks, results } = parsed.data;
      const listed = new Set(checks.map((check) => check.key));
      const reported = new Set(results.map((result) => result.key));
      const at = now();
      if (
        listed.size !== checks.length ||
        reported.size !== results.length ||
        results.some((result) => !listed.has(result.key) || result.at > at + AGENT_CLOCK_SKEW_MS)
      )
        return 'invalid' as const;
      const id = sourceId.data.id;
      return transaction(sqlite, () => {
        // The token may have been revoked or rotated since it was read: decide inside the write.
        const current = sqlite
          .prepare(
            'UPDATE docker_push_sources SET checks_received_at=? WHERE id=? AND token_hash=? AND revoked=0',
          )
          .run(at, id, digest(token));
        if (current.changes !== 1) return 'unauthorized' as const;
        sqlite.prepare('UPDATE agent_checks SET reported=0 WHERE source_id=?').run(id);
        const upsert = sqlite.prepare(
          `INSERT INTO agent_checks(source_id,key,name,type,interval,reported) VALUES(?,?,?,?,?,1)
           ON CONFLICT(source_id,key) DO UPDATE SET name=excluded.name,type=excluded.type,interval=excluded.interval,reported=1`,
        );
        // Type and interval belong to the agent; the monitor's name belongs to the person.
        const follow = sqlite.prepare(
          `UPDATE monitors SET check_type=?,check_interval=?
           WHERE id=(SELECT monitor_id FROM agent_monitors WHERE source_id=? AND key=?)`,
        );
        for (const check of checks) {
          upsert.run(id, check.key, check.name, check.type, check.interval);
          follow.run(check.type, check.interval, id, check.key);
        }
        // A check the agent no longer runs is forgotten unless someone made it a monitor.
        sqlite
          .prepare(
            `DELETE FROM agent_checks WHERE source_id=? AND reported=0
             AND key NOT IN (SELECT key FROM agent_monitors WHERE source_id=?)`,
          )
          .run(id, id);
        const store = sqlite.prepare(
          `UPDATE agent_checks SET reason=?,latency_ms=?,http_status=?,cert_expires_at=?,agent_at=?,received_at=?
           WHERE source_id=? AND key=? AND (agent_at IS NULL OR agent_at<?)`,
        );
        for (const result of results)
          store.run(
            result.reason,
            result.latencyMs,
            result.httpStatus ?? null,
            result.certExpiresAt ?? null,
            result.at,
            at,
            id,
            result.key,
            result.at,
          );
        return 'ok' as const;
      });
    },

    /** The checks a source reports or reported, with their last result and monitor, if any. */
    list(sourceId: string) {
      const rows = sqlite
        .prepare(
          `SELECT c.key,c.name,c.type,c.interval,c.reported,c.reason,c.latency_ms AS latencyMs,
             c.http_status AS httpStatus,c.cert_expires_at AS certExpiresAt,c.received_at AS receivedAt,
             a.monitor_id AS monitorId
           FROM agent_checks c LEFT JOIN agent_monitors a ON a.source_id=c.source_id AND a.key=c.key
           WHERE c.source_id=? ORDER BY c.name,c.key`,
        )
        .all(sourceId);
      const at = now();
      return z
        .array(checkRow)
        .parse(rows)
        .map((row) => ({
          key: row.key,
          name: row.name,
          type: row.type,
          interval: row.interval,
          reported: row.reported === 1,
          monitorId: row.monitorId,
          lastResult:
            row.reason === null || row.receivedAt === null
              ? null
              : {
                  status: AGENT_CHECK_REASONS[row.reason],
                  reason: row.reason,
                  latencyMs: row.latencyMs,
                  httpStatus: row.httpStatus,
                  receivedAt: row.receivedAt,
                  stale: at - row.receivedAt > checkStaleAfterMs(row.interval),
                },
        }));
    },

    /** When the source's last report of checks arrived, if ever. */
    receivedAt(sourceId: string) {
      const row = z
        .object({ at: z.number().nullable() })
        .optional()
        .parse(
          sqlite
            .prepare('SELECT checks_received_at AS at FROM docker_push_sources WHERE id=?')
            .get(sourceId),
        );
      return row?.at ?? null;
    },

    /**
     * Turns a reported check into a monitor, as one reviewed decision. The monitor starts private
     * and with the default alert settings; it is fed by the agent, never probed by Homora.
     */
    accept(sourceId: string, checkKey: string, actor: Actor) {
      return transaction(sqlite, () => {
        const row = z
          .object({ name: z.string(), type: z.enum(CHECK_TYPES), interval: z.number() })
          .optional()
          .parse(
            sqlite
              .prepare(
                `SELECT c.name,c.type,c.interval FROM agent_checks c
                 JOIN docker_push_sources s ON s.id=c.source_id
                 WHERE c.source_id=? AND c.key=? AND c.reported=1 AND s.revoked=0`,
              )
              .get(sourceId, checkKey),
          );
        const taken = sqlite
          .prepare('SELECT monitor_id AS id FROM agent_monitors WHERE source_id=? AND key=?')
          .get(sourceId, checkKey);
        if (taken) return { status: 'exists' as const };
        if (!row) return { status: 'not-found' as const };
        const created = sqlite
          .prepare('INSERT INTO monitors(name,check_type,check_interval) VALUES(?,?,?)')
          .run(row.name, row.type, row.interval);
        const monitorId = Number(created.lastInsertRowid);
        sqlite
          .prepare('INSERT INTO agent_monitors(monitor_id,source_id,key) VALUES(?,?,?)')
          .run(monitorId, sourceId, checkKey);
        sqlite
          .prepare(
            'INSERT INTO audit_events(actor,action,result,created_at,detail,ip_address) VALUES(?,?,?,?,?,?)',
          )
          .run(
            actor.id,
            'agent-check-accept',
            'ok',
            now(),
            `${sourceId}:${checkKey}`,
            actor.ipAddress.slice(0, 64),
          );
        return { status: 'created' as const, monitorId };
      });
    },

    /** What each agent monitor should record now, read in one query per monitor cycle. */
    readings(): Map<number, AgentReading> {
      const at = now();
      const rows = z.array(readingRow).parse(
        sqlite
          .prepare(
            `SELECT a.monitor_id AS monitorId,m.name,a.source_id AS sourceId,s.name AS sourceName,s.revoked,
               s.checks_received_at AS checksReceivedAt,c.reported,c.interval,c.reason,
               c.latency_ms AS latencyMs,c.http_status AS httpStatus,c.cert_expires_at AS certExpiresAt,
               c.received_at AS receivedAt
             FROM agent_monitors a JOIN monitors m ON m.id=a.monitor_id
             JOIN docker_push_sources s ON s.id=a.source_id
             LEFT JOIN agent_checks c ON c.source_id=a.source_id AND c.key=a.key`,
          )
          .all(),
      );
      return new Map(
        rows.map((row): [number, AgentReading] => {
          if (row.revoked) return [row.monitorId, { kind: 'none' }];
          if (isSilent(row.checksReceivedAt, at)) return [row.monitorId, { kind: 'silent' }];
          if (
            !row.reported ||
            row.reason === null ||
            row.receivedAt === null ||
            row.interval === null ||
            at - row.receivedAt > checkStaleAfterMs(row.interval)
          )
            return [row.monitorId, { kind: 'none' }];
          return [
            row.monitorId,
            {
              kind: 'result',
              reason: row.reason,
              latencyMs: row.latencyMs,
              httpStatus: row.httpStatus,
              ...(row.certExpiresAt === null ? {} : { certExpiresAt: row.certExpiresAt }),
              receivedAt: row.receivedAt,
            },
          ];
        }),
      );
    },

    /** Sources that hold agent monitors and are not revoked: one measurer each. */
    measurers(): AgentMeasurer[] {
      const at = now();
      const rows = z
        .array(
          z.object({
            sourceId: z.string(),
            sourceName: z.string(),
            checksReceivedAt: z.number().nullable(),
            monitorId: z.number(),
            name: z.string(),
          }),
        )
        .parse(
          sqlite
            .prepare(
              `SELECT s.id AS sourceId,s.name AS sourceName,s.checks_received_at AS checksReceivedAt,
                 m.id AS monitorId,m.name
               FROM agent_monitors a JOIN docker_push_sources s ON s.id=a.source_id
               JOIN monitors m ON m.id=a.monitor_id WHERE s.revoked=0 ORDER BY s.id,m.id`,
            )
            .all(),
        );
      const bySource = new Map<string, AgentMeasurer>();
      for (const row of rows) {
        const measurer = bySource.get(row.sourceId) ?? {
          sourceId: row.sourceId,
          name: row.sourceName,
          silent: isSilent(row.checksReceivedAt, at),
          monitors: [],
        };
        measurer.monitors.push({ id: row.monitorId, name: row.name });
        bySource.set(row.sourceId, measurer);
      }
      return [...bySource.values()];
    },

    /** Agent monitors of a source, for a removal that deletes them. */
    monitorCount(sourceId: string) {
      return z
        .object({ n: z.number() })
        .parse(
          sqlite
            .prepare('SELECT count(*) AS n FROM agent_monitors WHERE source_id=?')
            .get(sourceId),
        ).n;
    },
  };
}
