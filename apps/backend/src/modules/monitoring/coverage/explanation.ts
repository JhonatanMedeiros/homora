import type { DatabaseSync } from 'node:sqlite';
import type { ServiceStateExplanation } from '@homora/contracts';
import { CHECK_INTERVAL_DEFAULT } from '@homora/shared';
import { createObservationStore } from '../observations.js';
import { monitoringTargets } from '../service-source.js';
import { resolveCheckTarget } from '../target.js';
import { coverageReason } from './coverage.js';

/**
 * An address as shown to a person: scheme, host, port and path only. Credentials, query strings and
 * fragments often carry tokens, so they never leave the server.
 */
export function displayAddress(raw: string | null): string | null {
  if (!raw) return null;
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(raw)) {
    try {
      const url = new URL(raw);
      return `${url.protocol}//${url.host}${url.pathname}`;
    } catch {
      return null;
    }
  }
  const bare = raw.split(/[?#]/, 1)[0] ?? '';
  return bare.replace(/^[^@/]*@/, '') || null;
}

function targetOf(target: Parameters<typeof resolveCheckTarget>[0]) {
  try {
    return resolveCheckTarget(target);
  } catch {
    return null;
  }
}

const causes = {
  'missing-target': 'no-target',
  blocked: 'blocked',
  maintenance: 'maintenance',
} as const;

/**
 * Why a monitor shows the state it does, from the same rule as the coverage review. The server
 * decides the cause; the screen only words it.
 */
export function explainService(
  db: DatabaseSync,
  id: number,
  now = Date.now(),
): ServiceStateExplanation | null {
  const target = monitoringTargets(db, id)[0];
  if (!target) return null;
  const observation = createObservationStore(db)
    .list(now)
    .find((item) => item.id === id);
  const reason = coverageReason(target, observation, now);
  const agentName = target.agentSourceId
    ? (db.prepare('SELECT name FROM docker_push_sources WHERE id=?').get(target.agentSourceId)
        ?.name ?? '')
    : null;
  const late = agentName !== null;
  const cause = reason
    ? reason === 'stale' || reason === 'unknown'
      ? late
        ? ('agent-late' as const)
        : reason === 'stale'
          ? ('stale' as const)
          : ('not-checked' as const)
      : causes[reason]
    : ('ok' as const);
  const observedAt = observation?.lastAttempt ?? null;
  const hasCard = db.prepare('SELECT 1 FROM services WHERE id=?').get(id) !== undefined;
  return {
    id,
    kind: hasCard ? 'service' : 'probe',
    evaluatedAt: new Date(now).toISOString(),
    cause,
    openAddress: hasCard ? displayAddress(target.url) : null,
    target: displayAddress(targetOf(target)),
    source: late ? { kind: 'agent', name: String(agentName) } : { kind: 'homora' },
    observedAt: cause === 'no-target' ? null : observedAt,
    ageSeconds:
      observedAt && cause !== 'no-target'
        ? Math.max(0, Math.round((now - Date.parse(observedAt)) / 1000))
        : null,
    intervalSeconds: target.checkInterval ?? CHECK_INTERVAL_DEFAULT,
    reading:
      observation && observation.reason !== 'unchecked'
        ? { status: observation.status, reason: observation.reason }
        : null,
  };
}
