import { isWriteScope, SCOPES, type AgentScope, type Proposal } from './agent-model';
import type { ActivityEvent } from '@/features/monitoring/activity/activity-model';

export type ScopeAccess = { id: AgentScope; granted: boolean };
export type AccessDomain = { domain: string; read: ScopeAccess[]; suggest: ScopeAccess[] };

/** Every scope that exists, grouped by the area before the colon, marked with what was granted. */
export function accessDomains(granted: readonly string[]): AccessDomain[] {
  const domains = new Map<string, AccessDomain>();
  for (const { id } of SCOPES) {
    const domain = id.slice(0, id.lastIndexOf(':'));
    const entry = domains.get(domain) ?? { domain, read: [], suggest: [] };
    entry[isWriteScope(id) ? 'suggest' : 'read'].push({ id, granted: granted.includes(id) });
    domains.set(domain, entry);
  }
  return [...domains.values()];
}

export const hasAccess = (entry: AccessDomain) =>
  [...entry.read, ...entry.suggest].some((scope) => scope.granted);

/** What the agent has proposed, from every proposal it made. */
export function proposalUsage(agentId: string, proposals: readonly Proposal[]) {
  const own = proposals.filter((proposal) => proposal.author === agentId);
  return {
    submitted: own.length,
    approved: own.filter((proposal) => proposal.state === 'approved').length,
    rejected: own.filter((proposal) => proposal.state === 'rejected').length,
  };
}

/** Audited REST reads of the agent, by route, most used first. */
export function restReads(agentId: string, events: readonly ActivityEvent[]) {
  const counts = new Map<string, number>();
  for (const event of events)
    if (event.action === 'rest-read' && event.actor.id === agentId && event.detail)
      counts.set(event.detail, (counts.get(event.detail) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}
