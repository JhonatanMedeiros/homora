import type { Service } from '@homora/shared';
import { isRecord } from '@homora/utils';
import { recomputePageCounts } from '../fixtures/shared';
import { errorResponse, jsonResponse, matchPath, parsePositiveId } from './http';
import type { PlaygroundStore } from './store';

type ParsedDiff = {
  op?: string;
  id?: number;
  page?: string;
  service?: Partial<Service>;
};

function parseDiff(raw: string): ParsedDiff | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    return isRecord(parsed) ? (parsed as ParsedDiff) : null;
  } catch {
    return null;
  }
}

/**
 * Handles scripted agent proposal review and simulated integration widget placement.
 * Real agent token issuance, rotation, revocation and live connection credentials stay blocked (501).
 */
const stringList = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];

export function handleProposalAndWidgetWrite(
  store: PlaygroundStore,
  method: string,
  pathname: string,
  body: unknown,
): Response | null {
  if (method === 'PUT' && pathname === '/api/proposal-settings') {
    if (!isRecord(body) || typeof body.ttlMinutes !== 'number')
      return errorResponse(400, 'invalid-body');
    const ttlMinutes = Math.max(1, Math.min(120, Math.round(body.ttlMinutes)));
    store.mutate((state) => {
      state.proposalTtlMinutes = ttlMinutes;
    });
    return jsonResponse({ ttlMinutes });
  }

  let match = matchPath('/api/proposals/:id/review', pathname);
  if (match && method === 'POST') {
    const proposalId = match.id;
    if (!isRecord(body) || typeof body.approve !== 'boolean')
      return errorResponse(400, 'invalid-decision');
    const approve = body.approve;

    const outcome = store.mutate((state, now) => {
      const proposal = state.proposals.find((item) => item.id === proposalId);
      if (!proposal) return { kind: 'not-found' as const };
      if (proposal.state !== 'pending' || proposal.expiresAt <= now) {
        return { kind: 'unavailable' as const };
      }

      if (!approve) {
        proposal.state = 'rejected';
        state.activityEvents.unshift({
          id: store.allocateId(),
          createdAt: now,
          kind: 'proposal',
          action: 'proposal.rejected',
          outcome: 'success',
          actor: { type: 'user', name: state.profile.name },
          detail: 'Rejected scripted agent proposal',
          ipAddress: '198.51.100.10',
          proposalId: proposal.id,
        });
        return { kind: 'ok' as const, state: 'rejected' };
      }

      const diff = parseDiff(proposal.diff);
      if (!diff?.service) return { kind: 'stale' as const, reason: 'config-changed' as const };

      if (diff.op === 'create') {
        const category = diff.service.category?.trim() || 'Services';
        const targetPage =
          state.pages.find((p) => p.name === diff.page)?.id ?? state.pages[0]?.id ?? null;
        if (!state.groups.some((g) => g.name === category)) {
          state.groups.push({
            id: store.allocateId(),
            name: category,
            position: state.groups.length,
            pageId: targetPage,
            columns: null,
          });
        }
        const serviceId = store.allocateId();
        const created: Service = {
          id: serviceId,
          name: diff.service.name ?? 'Proposed Service',
          url: diff.service.url ?? 'https://proposed.lab.example',
          category,
          description: diff.service.description ?? '',
          icon: diff.service.icon ?? 'lucide:server',
          position: state.services.filter((s) => s.category === category).length,
          allowPrivate: diff.service.allowPrivate !== false,
          checkType: diff.service.checkType ?? 'http',
          checkInterval: diff.service.checkInterval ?? 60,
          openTarget: 'new-tab',
          pinned: false,
        };
        state.services.push(created);
        // Never fabricate historical availability for newly added services.
        state.observations[serviceId] = [];
        state.statuses[serviceId] = {
          status: 'unknown',
          reason: 'unchecked',
          httpStatus: null,
          latencyMs: null,
          lastAttempt: null,
        };
        state.monitorSettings[serviceId] = {
          failureThreshold: 2,
          recoveryThreshold: 1,
          degradedLatencyMs: 500,
        };
        state.pages = recomputePageCounts(state);
        proposal.state = 'approved';
        state.activityEvents.unshift({
          id: store.allocateId(),
          createdAt: now,
          kind: 'proposal',
          action: 'proposal.approved',
          outcome: 'success',
          actor: { type: 'user', name: state.profile.name },
          detail: `Approved adding ${created.name} to ${category}`,
          ipAddress: '198.51.100.10',
          proposalId: proposal.id,
        });
        return { kind: 'ok' as const, state: 'approved' };
      }

      if (diff.op === 'update' && typeof diff.id === 'number') {
        const target = state.services.find((s) => s.id === diff.id);
        if (!target) {
          proposal.staleReason = 'target-gone';
          return { kind: 'stale' as const, reason: 'target-gone' as const };
        }
        // Detect visitor drift on identity fields before applying an update proposal.
        if (
          (diff.service.name && target.name !== diff.service.name) ||
          (diff.service.url && target.url !== diff.service.url) ||
          (diff.service.category && target.category !== diff.service.category)
        ) {
          proposal.staleReason = 'config-changed';
          return { kind: 'stale' as const, reason: 'config-changed' as const };
        }
        if (diff.service.description !== undefined) target.description = diff.service.description;
        if (diff.service.icon !== undefined) target.icon = diff.service.icon;
        if (diff.service.checkInterval !== undefined)
          target.checkInterval = diff.service.checkInterval;
        proposal.state = 'approved';
        state.activityEvents.unshift({
          id: store.allocateId(),
          createdAt: now,
          kind: 'proposal',
          action: 'proposal.approved',
          outcome: 'success',
          actor: { type: 'user', name: state.profile.name },
          detail: `Approved update for ${target.name}`,
          ipAddress: '198.51.100.10',
          proposalId: proposal.id,
        });
        return { kind: 'ok' as const, state: 'approved' };
      }

      return { kind: 'stale' as const, reason: 'config-changed' as const };
    });

    if (outcome.kind === 'not-found') return errorResponse(404, 'proposal-unavailable');
    if (outcome.kind === 'unavailable') return errorResponse(409, 'proposal-unavailable');
    if (outcome.kind === 'stale')
      return errorResponse(409, 'proposal-stale', { staleReason: outcome.reason });
    return jsonResponse({ state: outcome.state });
  }

  if (method === 'POST' && pathname === '/api/widgets') {
    if (!isRecord(body) || typeof body.integrationId !== 'number')
      return errorResponse(400, 'invalid-widget');
    const created = store.mutate((state) => {
      const conn = state.connections.find((c) => c.id === body.integrationId);
      if (!conn) return null;
      const widget = {
        id: store.allocateId(),
        integrationId: conn.id,
        type: typeof body.type === 'string' ? body.type : conn.type,
        name: typeof body.name === 'string' && body.name.trim() ? body.name.trim() : conn.name,
        serviceId: typeof body.serviceId === 'number' ? body.serviceId : null,
        hiddenFields: stringList(body.hiddenFields),
      };
      state.integrationWidgets.push(widget);
      return widget;
    });
    return created ? jsonResponse(created, 201) : errorResponse(404, 'integration-not-found');
  }

  match = matchPath('/api/widgets/:id', pathname);
  if (match && method === 'PATCH') {
    const id = parsePositiveId(match.id);
    if (!id || !isRecord(body)) return errorResponse(400, 'invalid-widget');
    const updated = store.mutate((state) => {
      const widget = state.integrationWidgets.find((w) => w.id === id);
      if (!widget) return null;
      if (typeof body.name === 'string' && body.name.trim()) widget.name = body.name.trim();
      if (typeof body.serviceId === 'number' || body.serviceId === null)
        widget.serviceId = body.serviceId;
      if (body.hiddenFields !== undefined) widget.hiddenFields = stringList(body.hiddenFields);
      return widget;
    });
    return updated ? jsonResponse(updated) : errorResponse(404, 'widget-not-found');
  }
  if (match && method === 'DELETE') {
    const id = parsePositiveId(match.id);
    if (!id) return errorResponse(404, 'widget-not-found');
    const ok = store.mutate((state) => {
      const idx = state.integrationWidgets.findIndex((w) => w.id === id);
      if (idx < 0) return false;
      state.integrationWidgets.splice(idx, 1);
      return true;
    });
    return ok ? jsonResponse({ ok: true }) : errorResponse(404, 'widget-not-found');
  }

  return null;
}
