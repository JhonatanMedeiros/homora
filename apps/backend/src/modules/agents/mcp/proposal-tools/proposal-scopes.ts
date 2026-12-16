import { CONFIGURATION_SCOPES } from './configuration-proposals.mcp.js';

/** The scope each proposal kind needs, for single tools, batch items and reverts. */
const SCOPES = {
  service: 'proposals:create',
  'service-link': 'proposals:create',
  group: 'groups:propose',
  'card-order': 'proposals:create',
  widget: 'widgets:propose',
  'connection-setup': 'connections:propose',
  maintenance: 'maintenance:propose',
  page: 'organization:propose',
  probe: 'probes:propose',
  tag: 'organization:propose',
  acknowledgement: 'incidents:propose',
  link: 'organization:propose',
  pin: 'organization:propose',
  'public-visibility': 'public-status:propose',
  'incident-update': 'incidents:propose',
  'incident-report': 'incidents:report',
  runbook: 'knowledge:propose',
  inventory: 'inventory:propose',
  ...CONFIGURATION_SCOPES,
} as const;

/** Group columns are a layout change, so they need layout:propose like the single tool. */
export function proposalScopeOf(kind: string, change: unknown): string | undefined {
  if (kind === 'group' && (change as { op?: unknown } | null | undefined)?.op === 'set-columns')
    return 'layout:propose';
  return (SCOPES as Record<string, string>)[kind];
}

/** Whether a proposed incident note or report asks to appear on the public status page. */
export const publishes = (change: unknown) =>
  (change as { isPublic?: unknown } | null | undefined)?.isPublic === true;

/** What a change needs on top of its kind's scope: publishing, or reading what it revises. */
export function extraScopeOf(kind: string, change: unknown): string | undefined {
  if (publishes(change)) return 'public-status:propose';
  if (kind === 'runbook' && (change as { op?: unknown } | null | undefined)?.op === 'revise')
    return 'knowledge:read';
  if (kind === 'inventory' && (change as { op?: unknown } | null | undefined)?.op !== 'create')
    return 'inventory:read';
  return undefined;
}
