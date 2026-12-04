import type { DatabaseSync } from 'node:sqlite';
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
    'service-monitoring-update',
    'summary-layout-update',
    'page-widget-update',
    'link-type-create',
    'link-type-update',
    'link-type-delete',
    'incident-report',
    'incident-update',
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

type Row = {
  id: number;
  actor: string;
  action: string;
  result: string;
  created_at: number;
  detail: string | null;
  ip_address: string | null;
  proposal_id: string | null;
  user_name: string | null;
  agent_name: string | null;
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
        sqlite
          .prepare(
            "SELECT COUNT(*) AS count FROM audit_events WHERE action='login' AND result='failed' AND ip_address=? AND created_at>=?",
          )
          .get(ipAddress, now() - FAILED_LOGIN_WINDOW_MS) as { count: number }
      ).count;
    },
    list({ kind, outcome, before, limit = 50 }: AuditFilter = {}) {
      const where: string[] = [];
      const params: (string | number)[] = [];
      if (kind) {
        where.push(`e.action IN (${ACTIONS_BY_KIND[kind].map(() => '?').join(',')})`);
        params.push(...ACTIONS_BY_KIND[kind]);
      }
      if (outcome) {
        where.push(`e.result IN (${RESULTS_BY_OUTCOME[outcome].map(() => '?').join(',')})`);
        params.push(...RESULTS_BY_OUTCOME[outcome]);
      }
      if (before !== undefined) {
        where.push('e.id < ?');
        params.push(before);
      }
      const size = Math.min(Math.max(limit, 1), 100);
      const rows = sqlite
        .prepare(
          `SELECT e.id,e.actor,e.action,e.result,e.created_at,e.detail,e.ip_address,e.proposal_id,
                  u.name AS user_name, a.name AS agent_name
           FROM audit_events e
           LEFT JOIN "user" u ON e.actor = 'user:' || u.id
           LEFT JOIN agent_identities a ON e.actor = a.id
           ${where.length > 0 ? `WHERE ${where.join(' AND ')}` : ''}
           ORDER BY e.id DESC LIMIT ?`,
        )
        .all(...params, size + 1) as Row[];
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
