import type { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';
import { AGENT_CHECK_REASONS, CHECK_TYPES } from '@homora/shared';
import type { AgentMeasurer, AgentReading } from '../monitoring/index.js';
import { agentCheckReasons, ingestReport, transaction } from './agent-check-report.js';
import { PUSH_FRESHNESS_MS } from './push.js';

/**
 * Checks remote agents run from their own networks (ADR 0045). A reported check becomes a monitor
 * only when a person accepts it; the monitor engine then records the agent's results for it.
 */

type Actor = { id: string; ipAddress: string };
type Silence = (checksReceivedAt: number | null, at: number) => boolean;

const result = {
  reason: z.enum(agentCheckReasons).nullable(),
  latencyMs: z.number().nullable(),
  httpStatus: z.number().nullable(),
  certExpiresAt: z.number().nullable(),
  receivedAt: z.number().nullable(),
};
const checkRow = z.object({
  key: z.string(),
  name: z.string(),
  type: z.enum(CHECK_TYPES),
  interval: z.number(),
  reported: z.number(),
  monitorId: z.number().nullable(),
  ...result,
});
const readingRow = z.object({
  monitorId: z.number(),
  revoked: z.number(),
  checksReceivedAt: z.number().nullable(),
  reported: z.number().nullable(),
  interval: z.number().nullable(),
  ...result,
});
const measurerRow = z.object({
  sourceId: z.string(),
  sourceName: z.string(),
  checksReceivedAt: z.number().nullable(),
  monitorId: z.number(),
  name: z.string(),
});

/** A check that has not produced a result for this long, while its agent still reports, is stale. */
export const checkStaleAfterMs = (intervalSeconds: number) =>
  2 * intervalSeconds * 1000 + PUSH_FRESHNESS_MS;

/** The checks a source reports or reported, with their last result and monitor, if any. */
function listChecks(sqlite: DatabaseSync, sourceId: string, at: number) {
  const rows = sqlite
    .prepare(
      `SELECT c.key,c.name,c.type,c.interval,c.reported,c.reason,c.latency_ms AS latencyMs,
         c.http_status AS httpStatus,c.cert_expires_at AS certExpiresAt,c.received_at AS receivedAt,
         a.monitor_id AS monitorId
       FROM agent_checks c LEFT JOIN agent_monitors a ON a.source_id=c.source_id AND a.key=c.key
       WHERE c.source_id=? ORDER BY c.name,c.key`,
    )
    .all(sourceId);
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
}

function checksReceivedAt(sqlite: DatabaseSync, sourceId: string) {
  const row = z
    .object({ at: z.number().nullable() })
    .optional()
    .parse(
      sqlite
        .prepare('SELECT checks_received_at AS at FROM docker_push_sources WHERE id=?')
        .get(sourceId),
    );
  return row?.at ?? null;
}

/**
 * Turns a reported check into a monitor, as one reviewed decision. The monitor starts private
 * and with the default alert settings; it is fed by the agent, never probed by Homora.
 */
function acceptCheck(
  sqlite: DatabaseSync,
  sourceId: string,
  key: string,
  actor: Actor,
  at: number,
) {
  return transaction(sqlite, () => {
    const taken = sqlite
      .prepare('SELECT monitor_id AS id FROM agent_monitors WHERE source_id=? AND key=?')
      .get(sourceId, key);
    if (taken) return { status: 'exists' as const };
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
          .get(sourceId, key),
      );
    if (!row) return { status: 'not-found' as const };
    const created = sqlite
      .prepare('INSERT INTO monitors(name,check_type,check_interval) VALUES(?,?,?)')
      .run(row.name, row.type, row.interval);
    const monitorId = Number(created.lastInsertRowid);
    sqlite
      .prepare('INSERT INTO agent_monitors(monitor_id,source_id,key) VALUES(?,?,?)')
      .run(monitorId, sourceId, key);
    sqlite
      .prepare(
        'INSERT INTO audit_events(actor,action,result,created_at,detail,ip_address) VALUES(?,?,?,?,?,?)',
      )
      .run(
        actor.id,
        'agent-check-accept',
        'ok',
        at,
        `${sourceId}:${key}`,
        actor.ipAddress.slice(0, 64),
      );
    return { status: 'created' as const, monitorId };
  });
}

function readingOf(row: z.infer<typeof readingRow>, at: number, isSilent: Silence): AgentReading {
  if (row.revoked) return { kind: 'none' };
  if (isSilent(row.checksReceivedAt, at)) return { kind: 'silent' };
  if (
    !row.reported ||
    row.reason === null ||
    row.receivedAt === null ||
    row.interval === null ||
    at - row.receivedAt > checkStaleAfterMs(row.interval)
  )
    return { kind: 'none' };
  return {
    kind: 'result',
    reason: row.reason,
    latencyMs: row.latencyMs,
    httpStatus: row.httpStatus,
    ...(row.certExpiresAt === null ? {} : { certExpiresAt: row.certExpiresAt }),
    receivedAt: row.receivedAt,
  };
}

/** What each agent monitor should record now, read in one query per monitor cycle. */
function readReadings(sqlite: DatabaseSync, at: number, isSilent: Silence) {
  const rows = z.array(readingRow).parse(
    sqlite
      .prepare(
        `SELECT a.monitor_id AS monitorId,s.revoked,s.checks_received_at AS checksReceivedAt,
           c.reported,c.interval,c.reason,c.latency_ms AS latencyMs,c.http_status AS httpStatus,
           c.cert_expires_at AS certExpiresAt,c.received_at AS receivedAt
         FROM agent_monitors a JOIN docker_push_sources s ON s.id=a.source_id
         LEFT JOIN agent_checks c ON c.source_id=a.source_id AND c.key=a.key`,
      )
      .all(),
  );
  return new Map(rows.map((row) => [row.monitorId, readingOf(row, at, isSilent)]));
}

/** Sources that hold agent monitors and are not revoked: one measurer each. */
function readMeasurers(sqlite: DatabaseSync, at: number, isSilent: Silence): AgentMeasurer[] {
  const rows = z.array(measurerRow).parse(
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
}

export function createAgentChecks(sqlite: DatabaseSync, now: () => number = Date.now) {
  // Homora being down is not the agents being silent: they get a full window after a start.
  const startedAt = now();
  const isSilent: Silence = (receivedAt, at) =>
    at - Math.max(receivedAt ?? 0, startedAt) > PUSH_FRESHNESS_MS;
  return {
    ingest: (token: string, input: unknown) => ingestReport(sqlite, token, input, now()),
    list: (sourceId: string) => listChecks(sqlite, sourceId, now()),
    receivedAt: (sourceId: string) => checksReceivedAt(sqlite, sourceId),
    accept: (sourceId: string, key: string, actor: Actor) =>
      acceptCheck(sqlite, sourceId, key, actor, now()),
    readings: (): Map<number, AgentReading> => readReadings(sqlite, now(), isSilent),
    measurers: () => readMeasurers(sqlite, now(), isSilent),
  };
}
