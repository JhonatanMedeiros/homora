import { CORE_AGENT_SCOPES, type CheckType, type Service } from '@homora/shared';
import { integrationScopeOptions } from '@homora/integrations';
import type { AgentScope } from '@homora/contracts';

export type { AgentScope };
import { formatDateTime, t, tOr, type MessageKey } from '@/i18n/index';

import type { AgentIdentity, ProposalSummary } from '@homora/contracts';

export type Agent = AgentIdentity;
export type Proposal = ProposalSummary;
export type ServiceFields = {
  name?: string;
  url?: string;
  alias?: string | null;
  category?: string;
  description?: string;
  icon?: string;
  position?: number;
  allowPrivate?: boolean;
  checkInsecure?: boolean;
  openTarget?: 'new-tab' | 'same-tab';
  checkType?: CheckType;
  checkInterval?: number | null;
  expectedStatus?: string | null;
  checkPath?: string | null;
  checkUrl?: string | null;
  checkMatch?: string | null;
};
export type Diff = {
  op?: string;
  id?: number;
  service?: ServiceFields;
  /** Page a new service's group is created on (create proposals only). */
  page?: string;
  kind?: string;
  change?: { kind?: string; change?: unknown };
  before?: unknown;
  /** The approved proposal a revert undoes (ADR 0048). */
  revertOf?: string;
};

const coreScopeOption = (id: (typeof CORE_AGENT_SCOPES)[number]) => ({
  id,
  label: `scope.${id}` as const,
  hint: `scope.${id}.hint` as const,
});

export const SCOPES = [
  ...CORE_AGENT_SCOPES.slice(0, 10).map((id) => coreScopeOption(id)),
  ...integrationScopeOptions,
  ...CORE_AGENT_SCOPES.slice(10).map((id) => coreScopeOption(id)),
] as const;
/** Scopes that let an agent suggest changes (everything else only reads). */
export const isWriteScope = (id: string) => id === 'proposals:create' || id.endsWith(':propose');

/** Sensitive enough that no ready-made set includes them. */
const CHOSEN_BY_HAND = new Set([
  'agents:read',
  'audit:read',
  'knowledge:read',
  'inventory:read',
  'network:read',
]);

/** Ready-made permission sets offered when creating an agent; "custom" lets the user choose. */
export const PROFILES = {
  read: SCOPES.filter((scope) => !isWriteScope(scope.id) && !CHOSEN_BY_HAND.has(scope.id)).map(
    (scope): AgentScope => scope.id,
  ),
  suggest: ['services:read', 'proposals:create', 'groups:propose'],
} as const satisfies Record<string, readonly AgentScope[]>;
export type Profile = keyof typeof PROFILES | 'custom';

export const scopeLabel = (id: string) => {
  const scope = SCOPES.find((item) => item.id === id);
  return scope ? tOr(scope.label, 'labelFallback' in scope ? scope.labelFallback : id) : id;
};

export const scopeHint = (scope: (typeof SCOPES)[number]) =>
  tOr(scope.hint, 'hintFallback' in scope ? scope.hintFallback : '');

export const STATES: Record<string, MessageKey> = {
  pending: 'proposal.state.pending',
  stale: 'proposal.state.stale',
  approved: 'proposal.state.approved',
  rejected: 'proposal.state.rejected',
  expired: 'proposal.state.expired',
  withdrawn: 'proposal.state.withdrawn',
};

export function parseScopes(raw: string): string[] {
  try {
    const value: unknown = JSON.parse(raw);
    return Array.isArray(value)
      ? value.filter((item): item is string => typeof item === 'string')
      : [];
  } catch {
    return [];
  }
}

export function parseDiff(raw: string): Diff | null {
  try {
    const value: unknown = JSON.parse(raw);
    return value && typeof value === 'object' ? (value as Diff) : null;
  } catch {
    return null;
  }
}

export const FIELDS: [keyof ServiceFields, MessageKey][] = [
  ['name', 'field.name'],
  ['url', 'field.url'],
  ['alias', 'form.alias'],
  ['category', 'field.category'],
  ['description', 'field.description'],
  ['icon', 'field.icon'],
  ['position', 'field.position'],
  ['allowPrivate', 'field.allowPrivate'],
  ['checkInsecure', 'form.insecureTls'],
  ['openTarget', 'form.openTarget'],
  ['checkType', 'field.checkType'],
  ['checkInterval', 'field.checkInterval'],
  ['expectedStatus', 'form.expectedStatus'],
  ['checkPath', 'form.checkPath'],
  ['checkUrl', 'form.checkUrl'],
  ['checkMatch', 'check.match.keyword'],
];

const MANAGED_TITLES: Record<string, MessageKey> = {
  pin: 'proposal.managed.pin',
  link: 'proposal.managed.link',
  acknowledgement: 'proposal.managed.acknowledgement',
  tag: 'proposal.managed.tag',
  probe: 'proposal.managed.probe',
  page: 'proposal.managed.page',
  group: 'proposal.managed.group',
  'card-order': 'proposal.managed.card-order',
  widget: 'proposal.managed.widget',
  maintenance: 'proposal.managed.maintenance',
  'host-link': 'proposal.managed.host-link',
  'public-visibility': 'proposal.managed.public-visibility',
  'incident-update': 'proposal.managed.incident-update',
  'incident-report': 'proposal.managed.incident-report',
  'connection-delete': 'proposal.managed.connection-delete',
  'connection-setup': 'proposal.managed.connection-setup',
  'monitor-settings': 'proposal.managed.monitor-settings',
  dependency: 'proposal.managed.dependency',
  'widget-config': 'proposal.managed.widget-config',
  'summary-layout': 'proposal.managed.summary-layout',
  'link-type': 'proposal.managed.link-type',
  'service-link': 'proposal.managed.service-link',
  'service-defaults': 'proposal.managed.service-defaults',
  runbook: 'proposal.managed.runbook',
  inventory: 'proposal.managed.inventory',
};

/** Title of a reviewed change of Homora's own settings; unknown kinds read as a generic change. */
export function managedTitle(kind: string | undefined): MessageKey {
  return (kind && MANAGED_TITLES[kind]) || 'proposal.unknown';
}

/** One-line description of what a proposal changes, used by the compact rows. */
export function proposalSummary(diff: Diff | null, current?: Service): string {
  if (!diff) return t('proposal.unknown');
  if (diff.kind === 'agent') return t('proposal.agentChange');
  if (diff.kind === 'managed' && diff.change) {
    return t(managedTitle(diff.change.kind));
  }
  const name = diff.service?.name ?? current?.name;
  if (diff.op === 'create') return t('proposal.add', { name: name ?? t('proposal.newService') });
  const label = current?.name ?? name ?? t('proposal.serviceNumber', { id: diff.id ?? '' });
  if (diff.op === 'update') return t('proposal.update', { name: label });
  if (diff.op === 'delete') return t('proposal.remove', { name: label });
  return t('proposal.unknown');
}

/** Removes, revokes or cancels something: approving it asks for an explicit confirmation. */
export function isDestructive(diff: Diff | null): boolean {
  if (!diff) return false;
  if (diff.op === 'delete') return true;
  const inner = diff.change as { op?: unknown; change?: { op?: unknown } } | undefined;
  const op = diff.kind === 'agent' ? inner?.op : inner?.change?.op;
  return (
    op === 'delete' || op === 'page-delete' || op === 'revoke' || op === 'unlink' || op === 'cancel'
  );
}

/** Newest first, with the id as tiebreaker: the order never depends on what was decided before. */
export function byNewest(a: Proposal, b: Proposal) {
  return (b.createdAt ?? 0) - (a.createdAt ?? 0) || a.id.localeCompare(b.id);
}

export const formatDate = formatDateTime;

export type { Service };

/** Counts of what an agent can read and suggest, from its scopes. */
export function permissionCounts(agent: Agent) {
  const scopes = parseScopes(agent.scopes);
  const write = scopes.filter((id) => isWriteScope(id)).length;
  return { read: scopes.length - write, write };
}
