import type { DatabaseSync } from 'node:sqlite';
import { and, count, desc, eq, gte, inArray, lt, sql } from 'drizzle-orm';
import { agentIdentities, auditEvents, syncDatabase, user } from '@homora/db';
import type { AuditKind, AuditOutcome } from '@homora/shared';

import { noopLog, type Log } from './logger.js';

export type { AuditKind, AuditOutcome };

const ACTIONS_BY_KIND: Record<AuditKind, readonly string[]> = {
  access: ['login', 'logout', 'two-factor-recovery-used'],
  account: [
    'password-change',
    'email-change',
    'two-factor-enable',
    'two-factor-disable',
    'two-factor-codes-regenerate',
    'passkey-add',
    'passkey-rename',
    'passkey-remove',
    'oidc-link',
    'oidc-unlink',
    'oidc-config',
    'session-revoke',
    'sessions-revoke-others',
    'profile-update',
    'public-status-update',
    'service-public',
    'service-defaults-update',
    'monitoring-tls-insecure',
    'monitoring-ca-update',
    'monitoring-measurement',
    'service-host-link',
    'service-host-unlink',
    'service-host-external',
    'service-pin',
    'service-pin-order',
    'service-tags-update',
    'service-links-update',
    'resource-link-set',
    'resource-link-remove',
    'service-unpin',
    'service-acknowledge',
    'service-acknowledge-clear',
    'service-dependency-add',
    'service-dependency-remove',
    'probe-create',
    'probe-update',
    'probe-delete',
    'appearance-update',
    'appearance-reset',
    'custom-css-update',
    'custom-css-reset',
    'page-update',
    'page-widget-move',
    'page-widget-create',
    'page-widget-delete',
    'device-create',
    'device-revoke',
    'device-review-create',
    'device-review-revoke',
    'service-monitoring-update',
    'summary-layout-update',
    'page-widget-update',
    'link-type-create',
    'link-type-update',
    'link-type-delete',
    'incident-report',
    'incident-update',
    'knowledge-resolution-create',
    'knowledge-resolution-update',
    'knowledge-resolution-delete',
    'knowledge-runbook-create',
    'knowledge-runbook-revise',
    'knowledge-runbook-archive',
    'knowledge-runbook-delete',
    'knowledge-run-delete',
    'knowledge-import',
    'inventory-create',
    'inventory-update',
    'inventory-archive',
    'inventory-restore',
    'inventory-delete',
    'inventory-component',
    'inventory-maintenance',
    'inventory-link',
    'inventory-place',
    'inventory-network',
    'inventory-energy',
    'inventory-diagram',
    'inventory-house',
    'inventory-import',
    'inventory-suggestion',
    'inventory-device',
    'network-traffic',
  ],
  proposal: [
    'proposal',
    'review',
    'review-undo',
    'review-revert',
    'expiry',
    'withdraw',
    'proposal-recreate',
    'proposal-refresh',
    'proposal-ttl-update',
  ],
  agent: [
    'rest-read',
    'network-read',
    'agent-issue',
    'agent-create',
    'agent-update-scopes',
    'agent-revoke',
    'agent-rotate',
    'docker-source-create',
    'docker-source-rotate',
    'docker-source-revoke',
    'docker-source-remove',
    'docker-state-enable',
    'docker-state-disable',
    'agent-check-accept',
    'agent-auto-approval-update',
  ],
};
const RESULTS_BY_OUTCOME: Record<AuditOutcome, readonly string[]> = {
  success: ['ok', 'created', 'approved'],
  failure: ['failed'],
  refused: ['rejected', 'expired'],
};
const kindOf = (action: string) =>
  (Object.keys(ACTIONS_BY_KIND) as AuditKind[]).find((kind) =>
    ACTIONS_BY_KIND[kind].includes(action),
  ) ?? 'account';
const outcomeOf = (result: string): AuditOutcome =>
  result === 'failed'
    ? 'failure'
    : RESULTS_BY_OUTCOME.refused.includes(result)
      ? 'refused'
      : 'success';

export const ANONYMOUS_ACTOR = 'anonymous';
/** Events Homora records on its own, such as the monitor declaring that it cannot measure. */
export const SYSTEM_ACTOR = 'system';
export const FAILED_LOGIN_WINDOW_MS = 15 * 60_000;
const RETENTION_MS = 365 * 24 * 60 * 60_000;
const PRUNE_INTERVAL_MS = 60 * 60_000;

export type AuditInput = {
  actor: string;
  action: string;
  result: string;
  detail?: string | null;
  ipAddress?: string | null;
  proposalId?: string | null;
};

export type AuditFilter = {
  kind?: AuditKind;
  outcome?: AuditOutcome;
  /** Return events older than this event id. */
  before?: number;
  limit?: number;
};

/**
 * Activity feed over `audit_events`. Never store passwords or typed e-mail addresses here: a
 * failed sign-in keeps only the client address and the attempt count.
 */
export function createAuditLog(
  sqlite: DatabaseSync,
  now: () => number = Date.now,
  log: Log = noopLog,
) {
  let lastPrunedAt = -Infinity;
  function prune(at = now()) {
    lastPrunedAt = at;
    try {
      sqlite.prepare('DELETE FROM audit_events WHERE created_at < ?').run(at - RETENTION_MS);
    } catch (error) {
      // Retention is best effort: old events stay a little longer.
      log.warn({ err: error }, 'could not prune old audit events');
    }
  }
  prune();
  return {
    /** Records an event. A storage failure must never break the action being audited. */
    record(input: AuditInput) {
      const at = now();
      try {
        sqlite
          .prepare(
            'INSERT INTO audit_events(actor,action,proposal_id,result,created_at,detail,ip_address) VALUES(?,?,?,?,?,?,?)',
          )
          .run(
            input.actor,
            input.action,
            input.proposalId ?? null,
            input.result,
            at,
            input.detail?.slice(0, 200) ?? null,
            input.ipAddress?.slice(0, 64) ?? null,
          );
      } catch (error) {
        // Never throws into the audited action, but a lost security event is worth a line.
        log.error({ err: error, action: input.action }, 'could not record audit event');
      }
      if (at - lastPrunedAt >= PRUNE_INTERVAL_MS) prune(at);
    },
    /** Failed sign-ins from one address inside the throttle window. */
    recentFailedLogins(ipAddress: string) {
      return (
        syncDatabase(sqlite)
          .select({ n: count() })
          .from(auditEvents)
          .where(
            and(
              eq(auditEvents.action, 'login'),
              eq(auditEvents.result, 'failed'),
              eq(auditEvents.ipAddress, ipAddress),
              gte(auditEvents.createdAt, now() - FAILED_LOGIN_WINDOW_MS),
            ),
          )
          .get()?.n ?? 0
      );
    },
    list({ kind, outcome, before, limit = 50 }: AuditFilter = {}) {
      const size = Math.min(Math.max(limit, 1), 100);
      const rows = syncDatabase(sqlite)
        .select({
          id: auditEvents.id,
          actor: auditEvents.actor,
          action: auditEvents.action,
          result: auditEvents.result,
          created_at: auditEvents.createdAt,
          detail: auditEvents.detail,
          ip_address: auditEvents.ipAddress,
          proposal_id: auditEvents.proposalId,
          user_name: user.name,
          agent_name: agentIdentities.name,
        })
        .from(auditEvents)
        .leftJoin(user, eq(auditEvents.actor, sql`'user:' || ${user.id}`))
        .leftJoin(agentIdentities, eq(auditEvents.actor, agentIdentities.id))
        .where(
          and(
            kind ? inArray(auditEvents.action, [...ACTIONS_BY_KIND[kind]]) : undefined,
            outcome ? inArray(auditEvents.result, [...RESULTS_BY_OUTCOME[outcome]]) : undefined,
            before === undefined ? undefined : lt(auditEvents.id, before),
          ),
        )
        .orderBy(desc(auditEvents.id))
        .limit(size + 1)
        .all();
      const page = rows.slice(0, size);
      return {
        events: page.map((row) => ({
          id: row.id,
          createdAt: row.created_at,
          kind: kindOf(row.action),
          action: row.action,
          outcome: outcomeOf(row.result),
          actor: row.actor.startsWith('user:')
            ? { type: 'user' as const, name: row.user_name }
            : row.actor === ANONYMOUS_ACTOR
              ? { type: 'anonymous' as const, name: null }
              : row.actor === SYSTEM_ACTOR
                ? { type: 'system' as const, name: null }
                : { type: 'agent' as const, name: row.agent_name, id: row.actor },
          detail: row.detail,
          ipAddress: row.ip_address,
          proposalId: row.proposal_id,
        })),
        nextBefore: rows.length > size ? (page.at(-1)?.id ?? null) : null,
      };
    },
  };
}

export type AuditLog = ReturnType<typeof createAuditLog>;
