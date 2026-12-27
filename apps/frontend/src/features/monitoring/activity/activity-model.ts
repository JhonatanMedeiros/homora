import { addDays } from '@homora/utils';
import type { AuditKind, AuditOutcome } from '@homora/shared';
import type { MessageKey } from '@/i18n';
import { dates } from '@/i18n/index';

export type ActivityKind = AuditKind;
export type ActivityOutcome = AuditOutcome;

export type ActivityEvent = {
  id: number;
  createdAt: number;
  kind: ActivityKind;
  action: string;
  outcome: ActivityOutcome;
  /** `id` is set for agents, so their events can be matched without relying on the name. */
  actor: { type: 'user' | 'agent' | 'anonymous' | 'system'; name: string | null; id?: string };
  detail: string | null;
  ipAddress: string | null;
  proposalId: string | null;
};

export type ActivityPage = { events: ActivityEvent[]; nextBefore: number | null };

const TITLES = new Set<string>([
  'login.success',
  'login.failure',
  'logout',
  'password-change.success',
  'password-change.failure',
  'email-change.success',
  'email-change.failure',
  'two-factor-enable.success',
  'two-factor-enable.failure',
  'two-factor-disable.success',
  'two-factor-disable.failure',
  'two-factor-codes-regenerate.success',
  'two-factor-codes-regenerate.failure',
  'two-factor-recovery-used',
  'passkey-add.success',
  'passkey-add.failure',
  'passkey-rename.success',
  'passkey-remove.success',
  'passkey-remove.failure',
  'oidc-link.success',
  'oidc-link.failure',
  'oidc-unlink.success',
  'oidc-unlink.failure',
  'session-revoke',
  'sessions-revoke-others',
  'profile-update',
  'public-status-update',
  'service-public',
  'monitoring-measurement.failure',
  'monitoring-measurement.success',
  'appearance-update',
  'appearance-reset',
  'custom-css-update',
  'custom-css-reset',
  'page-update',
  'proposal',
  'review.success',
  'review.refused',
  'review.failure',
  'review-undo',
  'review-revert',
  'agent-auto-approval-update',
  'service-monitoring-update',
  'summary-layout-update',
  'page-widget-update',
  'link-type-create',
  'link-type-update',
  'link-type-delete',
  'service-links-update',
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
  'expiry',
  'proposal-recreate',
  'proposal-refresh',
  'proposal-ttl-update',
  'withdraw',
  'docker-source-create',
  'docker-source-rotate',
  'docker-source-revoke',
  'docker-source-remove',
  'docker-state-enable',
  'docker-state-disable',
  'rest-read',
  'network-read',
  'agent-check-accept',
  'agent-issue',
  'agent-create',
  'agent-update-scopes',
  'agent-revoke',
  'agent-rotate',
  'device-create',
  'device-revoke',
]);

/** Translation key for the event title; unknown actions fall back to a generic label. */
export function eventTitleKey(event: Pick<ActivityEvent, 'action' | 'outcome'>): MessageKey {
  const specific = `${event.action}.${event.outcome}`;
  const key = TITLES.has(specific) ? specific : TITLES.has(event.action) ? event.action : 'other';
  return `activity.event.${key}` as MessageKey;
}

/** Groups newest-first events by local calendar day. */
export function groupByDay(events: ActivityEvent[], now = new Date()) {
  const { dayKey } = dates();
  const yesterday = addDays(dayKey(now), -1);
  const groups: { key: string; label: 'today' | 'yesterday' | Date; events: ActivityEvent[] }[] =
    [];
  for (const event of events) {
    const date = new Date(event.createdAt);
    const key = dayKey(date);
    let group = groups.find((item) => item.key === key);
    if (!group) {
      group = {
        key,
        label: key === dayKey(now) ? 'today' : key === yesterday ? 'yesterday' : date,
        events: [],
      };
      groups.push(group);
    }
    group.events.push(event);
  }
  return groups;
}
