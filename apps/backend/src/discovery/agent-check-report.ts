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

/**
 * `POST /docker-push/checks` (ADR 0045): an agent reports what it runs and its newest results
 * with its source token. Everything it sends is untrusted: strictly validated, all or nothing.
 */

const key = z.string().refine(isAgentCheckKey);
export const agentCheckReasons = Object.keys(AGENT_CHECK_REASONS) as [
  AgentCheckReason,
  ...AgentCheckReason[],
];
const descriptor = z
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
  .strict();
const result = z
  .object({
    key,
    at: z.number().int().positive().safe(),
    reason: z.enum(agentCheckReasons),
    latencyMs: z.number().int().min(0).max(AGENT_LATENCY_MAX_MS).nullable(),
    httpStatus: z.number().int().min(100).max(599).optional(),
    certExpiresAt: z.number().int().positive().safe().optional(),
  })
  .strict();
export const agentChecksReportSchema = z
  .object({
    version: z.literal(AGENT_CHECKS_VERSION),
    checks: z.array(descriptor).max(AGENT_CHECKS_MAX),
    results: z.array(result).max(AGENT_CHECKS_MAX),
  })
  .strict();
type Report = z.infer<typeof agentChecksReportSchema>;

const digest = (token: string) => createHash('sha256').update(token).digest('hex');

export const transaction = <T>(sqlite: DatabaseSync, run: () => T): T => {
  sqlite.exec('BEGIN IMMEDIATE');
  try {
    const value = run();
    sqlite.exec('COMMIT');
    return value;
  } catch (error) {
    sqlite.exec('ROLLBACK');
    throw error;
  }
};

/** A report whose keys are unique, whose results name listed checks and none from the future. */
function parseReport(input: unknown, at: number): Report | null {
  const parsed = agentChecksReportSchema.safeParse(input);
  if (!parsed.success) return null;
  const { checks, results } = parsed.data;
  const listed = new Set(checks.map((check) => check.key));
  const reported = new Set(results.map((item) => item.key));
  const consistent =
    listed.size === checks.length &&
    reported.size === results.length &&
    results.every((item) => listed.has(item.key) && item.at <= at + AGENT_CLOCK_SKEW_MS);
  return consistent ? parsed.data : null;
}

/** Replaces the catalogue; type and interval follow the agent, a monitor's name the person. */
function storeCatalogue(sqlite: DatabaseSync, sourceId: string, checks: Report['checks']) {
  sqlite.prepare('UPDATE agent_checks SET reported=0 WHERE source_id=?').run(sourceId);
  const upsert = sqlite.prepare(
    `INSERT INTO agent_checks(source_id,key,name,type,interval,reported) VALUES(?,?,?,?,?,1)
     ON CONFLICT(source_id,key) DO UPDATE SET name=excluded.name,type=excluded.type,interval=excluded.interval,reported=1`,
  );
  const follow = sqlite.prepare(
    `UPDATE monitors SET check_type=?,check_interval=?
     WHERE id=(SELECT monitor_id FROM agent_monitors WHERE source_id=? AND key=?)`,
  );
  for (const check of checks) {
    upsert.run(sourceId, check.key, check.name, check.type, check.interval);
    follow.run(check.type, check.interval, sourceId, check.key);
  }
  // A check the agent no longer runs is forgotten unless someone made it a monitor.
  sqlite
    .prepare(
      `DELETE FROM agent_checks WHERE source_id=? AND reported=0
       AND key NOT IN (SELECT key FROM agent_monitors WHERE source_id=?)`,
    )
    .run(sourceId, sourceId);
}

/** Keeps only the newest result per key, so a delayed retry never overwrites a fresher one. */
function storeResults(
  sqlite: DatabaseSync,
  sourceId: string,
  results: Report['results'],
  at: number,
) {
  const store = sqlite.prepare(
    `UPDATE agent_checks SET reason=?,latency_ms=?,http_status=?,cert_expires_at=?,agent_at=?,received_at=?
     WHERE source_id=? AND key=? AND (agent_at IS NULL OR agent_at<?)`,
  );
  for (const item of results)
    store.run(
      item.reason,
      item.latencyMs,
      item.httpStatus ?? null,
      item.certExpiresAt ?? null,
      item.at,
      at,
      sourceId,
      item.key,
      item.at,
    );
}

export function ingestReport(sqlite: DatabaseSync, token: string, input: unknown, at: number) {
  if (!/^[a-f0-9]{64}$/u.test(token)) return 'unauthorized' as const;
  const hash = digest(token);
  const source = z
    .object({ id: z.string() })
    .safeParse(
      sqlite
        .prepare('SELECT id FROM docker_push_sources WHERE token_hash=? AND revoked=0')
        .get(hash),
    );
  if (!source.success) return 'unauthorized' as const;
  const report = parseReport(input, at);
  if (!report) return 'invalid' as const;
  const sourceId = source.data.id;
  return transaction(sqlite, () => {
    // The token may have been revoked or rotated since it was read: decide inside the write.
    const current = sqlite
      .prepare(
        'UPDATE docker_push_sources SET checks_received_at=? WHERE id=? AND token_hash=? AND revoked=0',
      )
      .run(at, sourceId, hash);
    if (current.changes !== 1) return 'unauthorized' as const;
    storeCatalogue(sqlite, sourceId, report.checks);
    storeResults(sqlite, sourceId, report.results, at);
    return 'ok' as const;
  });
}
