import {
  contrastProblems,
  DEFAULT_APPEARANCE,
  INCIDENT_PHASES,
  parseAppearance,
  type IncidentPhase,
} from '@homora/shared';
import { isRecord } from '@homora/utils';
import { emptyResponse, errorResponse, jsonResponse, matchPath, parsePositiveId } from './http';
import type { PlaygroundStore } from './store';

/** Handles appearance, monitoring settings, maintenance, incident updates, probes and inbox writes. */
export function handleOpsWrite(
  store: PlaygroundStore,
  method: string,
  pathname: string,
  body: unknown,
): Response | null {
  if (pathname === '/api/appearance' && method === 'PUT') {
    const parsed = parseAppearance(body);
    if (!parsed) return errorResponse(400, 'invalid-appearance');
    // Background image uploads are excluded from Playground; keep bundled backgrounds only.
    const safe = { ...parsed, image: null };
    const problems = contrastProblems(safe);
    if (problems.length > 0) return errorResponse(422, 'appearance-contrast', { problems });
    store.mutate((state) => {
      state.appearance = safe;
    });
    return jsonResponse({ appearance: safe });
  }

  if (pathname === '/api/appearance' && method === 'DELETE') {
    const reset = { ...DEFAULT_APPEARANCE };
    store.mutate((state) => {
      state.appearance = reset;
    });
    return jsonResponse({ appearance: reset });
  }

  if (pathname === '/api/inbox/read-all' && method === 'POST') {
    store.mutate((state, now) => {
      for (const item of state.inboxItems) {
        if (item.readAt === null) item.readAt = now;
      }
    });
    return jsonResponse({ ok: true });
  }

  let match = matchPath('/api/inbox/:id/read', pathname);
  if (match && method === 'POST') {
    const id = parsePositiveId(match.id);
    if (!id) return errorResponse(404, 'not-found');
    const ok = store.mutate((state, now) => {
      const item = state.inboxItems.find((entry) => entry.id === id);
      if (!item) return false;
      item.readAt = now;
      return true;
    });
    return ok ? jsonResponse({ ok: true }) : errorResponse(404, 'not-found');
  }

  match = matchPath('/api/services/:id/monitoring', pathname);
  if (match && method === 'PUT') {
    const id = parsePositiveId(match.id);
    if (!id || !isRecord(body)) return errorResponse(400, 'invalid-body');
    const saved = store.mutate((state) => {
      if (!state.services.some((s) => s.id === id)) return null;
      const current = state.monitorSettings[id] ?? {
        failureThreshold: 2,
        recoveryThreshold: 1,
        degradedLatencyMs: 500,
      };
      const next = {
        failureThreshold:
          typeof body.failureThreshold === 'number'
            ? body.failureThreshold
            : current.failureThreshold,
        recoveryThreshold:
          typeof body.recoveryThreshold === 'number'
            ? body.recoveryThreshold
            : current.recoveryThreshold,
        degradedLatencyMs:
          body.degradedLatencyMs === null || typeof body.degradedLatencyMs === 'number'
            ? body.degradedLatencyMs
            : current.degradedLatencyMs,
      };
      state.monitorSettings[id] = next;
      return next;
    });
    return saved ? jsonResponse(saved) : errorResponse(404, 'service-not-found');
  }

  match = matchPath('/api/services/:id/maintenance', pathname);
  if (match && method === 'POST') {
    const id = parsePositiveId(match.id);
    if (!id || !isRecord(body)) return errorResponse(400, 'invalid-body');
    const startsAt = typeof body.startsAt === 'number' ? body.startsAt : 0;
    const endsAt = typeof body.endsAt === 'number' ? body.endsAt : 0;
    if (endsAt <= startsAt) return errorResponse(400, 'invalid-maintenance');
    const created = store.mutate((state) => {
      if (!state.services.some((s) => s.id === id)) return null;
      const win = {
        id: store.allocateId(),
        serviceId: id,
        startsAt,
        endsAt,
        note: typeof body.note === 'string' ? body.note.trim() : '',
      };
      state.maintenance.push(win);
      return win;
    });
    return created ? jsonResponse(created, 201) : errorResponse(404, 'service-not-found');
  }

  match = matchPath('/api/maintenance/:id', pathname);
  if (match && method === 'DELETE') {
    const id = parsePositiveId(match.id);
    if (!id) return errorResponse(404, 'maintenance-not-found');
    const ok = store.mutate((state) => {
      const index = state.maintenance.findIndex((win) => win.id === id);
      if (index < 0) return false;
      state.maintenance.splice(index, 1);
      return true;
    });
    return ok ? emptyResponse(204) : errorResponse(404, 'maintenance-not-found');
  }

  match = matchPath('/api/services/:id/incidents', pathname);
  if (match && method === 'POST') {
    const id = parsePositiveId(match.id);
    if (!id || !isRecord(body)) return errorResponse(400, 'invalid-body');
    const message = typeof body.message === 'string' ? body.message.trim() : '';
    if (!message) return errorResponse(400, 'invalid-body');
    const phase: IncidentPhase =
      typeof body.phase === 'string' && (INCIDENT_PHASES as readonly string[]).includes(body.phase)
        ? (body.phase as IncidentPhase)
        : 'investigating';
    const created = store.mutate((state, now) => {
      if (!state.services.some((s) => s.id === id)) return null;
      const incidentId = store.allocateId();
      const incident = {
        id: incidentId,
        serviceId: id,
        startedAt: now,
        endedAt: phase === 'resolved' ? now : null,
        reason: 'manual',
        httpStatus: null,
        failedChecks: 0,
        origin: 'manual' as const,
      };
      const update = {
        id: store.allocateId(),
        incidentId,
        phase,
        message,
        isPublic: body.isPublic === true,
        author: { kind: 'user' as const, name: state.profile.name },
        createdAt: now,
        editedAt: null,
        deletable: true,
      };
      state.incidents.unshift(incident);
      state.incidentUpdates[incidentId] = [update];
      return { incident, update };
    });
    return created ? jsonResponse(created, 201) : errorResponse(404, 'service-not-found');
  }

  match = matchPath('/api/services/:id/incidents/:incidentId/updates', pathname);
  if (match && method === 'POST') {
    const incidentId = parsePositiveId(match.incidentId);
    if (!incidentId || !isRecord(body)) return errorResponse(400, 'invalid-body');
    const message = typeof body.message === 'string' ? body.message.trim() : '';
    if (!message) return errorResponse(400, 'invalid-body');
    const phase: IncidentPhase =
      typeof body.phase === 'string' && (INCIDENT_PHASES as readonly string[]).includes(body.phase)
        ? (body.phase as IncidentPhase)
        : 'monitoring';
    const added = store.mutate((state, now) => {
      const incident = state.incidents.find((inc) => inc.id === incidentId);
      if (!incident) return null;
      if (phase === 'resolved' && incident.endedAt === null) incident.endedAt = now;
      const update = {
        id: store.allocateId(),
        incidentId,
        phase,
        message,
        isPublic: body.isPublic === true,
        author: { kind: 'user' as const, name: state.profile.name },
        createdAt: now,
        editedAt: null,
        deletable: true,
      };
      const list = state.incidentUpdates[incidentId] ?? [];
      list.push(update);
      state.incidentUpdates[incidentId] = list;
      return { incident, update };
    });
    return added ? jsonResponse(added, 201) : errorResponse(404, 'incident-not-found');
  }

  return null;
}
