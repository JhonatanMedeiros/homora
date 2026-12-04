import { CONFIGURATION_SCOPES } from './configuration-proposal-tools.js';

/** The scope each proposal kind needs, for single tools, batch items and reverts. */
const SCOPES = {
  service: 'proposals:create',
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
