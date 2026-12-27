/** Built-in agent scopes independent of integration-specific scopes. */
export const CORE_AGENT_SCOPES = [
  'services:read',
  'probes:read',
  'probes:propose',
  'incidents:read',
  'incidents:propose',
  'notifications:read',
  'organization:propose',
  'agents:read',
  'agents:propose',
  'audit:read',
  'proposals:create',
  'maintenance:propose',
  'public-status:propose',
  'groups:propose',
  'widgets:read',
  'widgets:propose',
  'integrations:read',
  'connections:propose',
  'discovery:read',
  'hosts:read',
  'hosts:propose',
  'monitoring:propose',
  'layout:propose',
  'settings:propose',
  'incidents:report',
  'knowledge:read',
  'knowledge:propose',
  'inventory:read',
  'inventory:propose',
  'network:read',
] as const;

export type CoreAgentScope = (typeof CORE_AGENT_SCOPES)[number];

/**
 * Categories of agent proposals a person may let apply without review (ADR 0048). Only reversible
 * changes qualify; deletions, credentials, publication and incidents never do.
 */
export const AUTO_APPROVAL_CATEGORIES = ['organization', 'acknowledgement', 'layout'] as const;
export type AutoApprovalCategory = (typeof AUTO_APPROVAL_CATEGORIES)[number];
/** Auto-approvals per agent per rolling hour; past it, proposals wait for review. */
export const AUTO_APPROVAL_HOURLY_LIMIT = 20;
