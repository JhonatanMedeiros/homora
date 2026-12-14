import {
  incidents,
  inbox,
  monitoring,
  services as serviceRoutes,
  widgetSources,
} from '@homora/contracts';
import { invalidate } from '@/lib/server-state';
import { MINUTE_MS } from '../clock';
import {
  MAX_OBSERVATIONS_PER_SERVICE,
  type ScenarioState,
  type SimulatedObservation,
} from '../types';
import { seededJitter } from './history';
import type { PlaygroundStore } from './store';

export type SimulatedEventKind = 'failure' | 'slowdown' | 'recovery';

export type SimulatedEventResult = {
  serviceId: number;
  serviceName: string;
  kind: SimulatedEventKind;
  observedAt: number;
  incidentId: number | null;
};

function appendBoundedObservation(
  state: ScenarioState,
  serviceId: number,
  obs: SimulatedObservation,
): void {
  const list = state.observations[serviceId] ?? [];
  list.push(obs);
  if (list.length > MAX_OBSERVATIONS_PER_SERVICE) {
    list.splice(0, list.length - MAX_OBSERVATIONS_PER_SERVICE);
  }
  state.observations[serviceId] = list;
}

function nextMonotonicTimestamp(state: ScenarioState, serviceId: number, clockNow: number): number {
  const last = state.observations[serviceId]?.at(-1)?.observedAt ?? 0;
  return clockNow > last ? clockNow : last + 1000;
}

/**
 * Applies an explicit visitor-triggered simulated monitoring transition (`failure`, `slowdown`,
 * or `recovery`) to a service. Keeps timestamps ordered, distinguishes degraded latency from
 * downtime, avoids duplicate open incidents, and closes an open incident cleanly on recovery.
 */
export function simulateServiceEvent(
  store: PlaygroundStore,
  serviceId: number,
  kind: SimulatedEventKind,
): SimulatedEventResult | null {
  return store.mutate((state, clockNow) => {
    const service = state.services.find((s) => s.id === serviceId);
    if (!service) return null;

    const observedAt = nextMonotonicTimestamp(state, serviceId, clockNow);
    if (observedAt > store.clock.now()) store.clock.setNow(observedAt);

    const monitor = state.monitorSettings[serviceId] ?? {
      failureThreshold: 2,
      recoveryThreshold: 1,
      degradedLatencyMs: 500,
    };
    const openIncident = state.incidents.find(
      (inc) => inc.serviceId === serviceId && inc.endedAt === null,
    );

    if (kind === 'failure') {
      appendBoundedObservation(state, serviceId, {
        observedAt,
        status: 'unavailable',
        reason: 'no-response',
        httpStatus: null,
        latencyMs: null,
      });
      state.statuses[serviceId] = {
        status: 'unavailable',
        reason: 'no-response',
        httpStatus: null,
        latencyMs: null,
        lastAttempt: new Date(observedAt).toISOString(),
      };
      if (openIncident) {
        openIncident.failedChecks += 1;
        return {
          serviceId,
          serviceName: service.name,
          kind,
          observedAt,
          incidentId: openIncident.id,
        };
      }
      const incidentId = store.allocateId();
      state.incidents.unshift({
        id: incidentId,
        serviceId,
        startedAt: observedAt,
        endedAt: null,
        reason: 'no-response',
        httpStatus: null,
        failedChecks: 1,
        origin: 'automatic',
      });
      state.incidentUpdates[incidentId] = [
        {
          id: store.allocateId(),
          incidentId,
          phase: 'investigating',
          message: 'Simulated outage triggered from Playground monitoring controls.',
          isPublic: false,
          author: { kind: 'user', name: state.profile.name },
          createdAt: observedAt,
          editedAt: null,
          deletable: true,
        },
      ];
      state.inboxItems.unshift({
        id: store.allocateId(),
        kind: 'incident-opened',
        title: `${service.name} is unavailable`,
        body: 'Simulated failure triggered in Homora Playground.',
        serviceId,
        probe: false,
        proposalId: null,
        createdAt: observedAt,
        readAt: null,
      });
      return { serviceId, serviceName: service.name, kind, observedAt, incidentId };
    }

    if (kind === 'slowdown') {
      const degradedLatency = Math.max((monitor.degradedLatencyMs ?? 500) + 380, 880);
      appendBoundedObservation(state, serviceId, {
        observedAt,
        status: 'available',
        reason: 'responding',
        httpStatus: 200,
        latencyMs: degradedLatency,
      });
      state.statuses[serviceId] = {
        status: 'available',
        reason: 'responding',
        httpStatus: 200,
        latencyMs: degradedLatency,
        lastAttempt: new Date(observedAt).toISOString(),
      };
      // Slowdown is degraded performance, not downtime: close any open outage once.
      if (openIncident) {
        openIncident.endedAt = observedAt;
      }
      return {
        serviceId,
        serviceName: service.name,
        kind,
        observedAt,
        incidentId: openIncident?.id ?? null,
      };
    }

    // Recovery: healthy normal latency; close any open incident once and preserve history.
    const healthyLatency = 26 + (serviceId % 23);
    appendBoundedObservation(state, serviceId, {
      observedAt,
      status: 'available',
      reason: 'responding',
      httpStatus: 200,
      latencyMs: healthyLatency,
    });
    state.statuses[serviceId] = {
      status: 'available',
      reason: 'responding',
      httpStatus: 200,
      latencyMs: healthyLatency,
      lastAttempt: new Date(observedAt).toISOString(),
    };
    if (openIncident) {
      openIncident.endedAt = observedAt;
      const updates = state.incidentUpdates[openIncident.id] ?? [];
      updates.push({
        id: store.allocateId(),
        incidentId: openIncident.id,
        phase: 'resolved',
        message: 'Simulated recovery completed.',
        isPublic: false,
        author: { kind: 'user', name: state.profile.name },
        createdAt: observedAt,
        editedAt: null,
        deletable: true,
      });
      state.incidentUpdates[openIncident.id] = updates;
      state.inboxItems.unshift({
        id: store.allocateId(),
        kind: 'incident-recovered',
        title: `${service.name} recovered`,
        body: 'Simulated recovery recorded in Homora Playground.',
        serviceId,
        probe: false,
        proposalId: null,
        createdAt: observedAt,
        readAt: null,
      });
    }
    return {
      serviceId,
      serviceName: service.name,
      kind,
      observedAt,
      incidentId: openIncident?.id ?? null,
    };
  });
}

/**
 * Advances the simulation clock by `stepMs` and appends one bounded observation per already
 * monitored service. Never fabricates history for unmonitored services (0 prior observations).
 */
export function tickSimulatedMetrics(store: PlaygroundStore, stepMs: number = MINUTE_MS): number {
  const nextNow = store.clock.advance(stepMs);
  const state = store.getState();

  for (const service of state.services) {
    const existing = state.observations[service.id];
    const currentStatus = state.statuses[service.id];
    // Preserve honest unknown state for newly created or unmonitored services.
    if (
      !existing ||
      existing.length === 0 ||
      !currentStatus ||
      currentStatus.status === 'unknown'
    ) {
      continue;
    }

    const observedAt = nextMonotonicTimestamp(state, service.id, nextNow);
    if (currentStatus.status === 'unavailable') {
      appendBoundedObservation(state, service.id, {
        observedAt,
        status: 'unavailable',
        reason: currentStatus.reason ?? 'no-response',
        httpStatus: currentStatus.httpStatus ?? null,
        latencyMs: null,
      });
      currentStatus.lastAttempt = new Date(observedAt).toISOString();
      const open = state.incidents.find(
        (inc) => inc.serviceId === service.id && inc.endedAt === null,
      );
      if (open) open.failedChecks += 1;
      continue;
    }

    const prevLatency = currentStatus.latencyMs ?? 32;
    const jitter = seededJitter(
      service.id,
      Math.floor(observedAt / MINUTE_MS),
      Math.max(4, Math.round(prevLatency * 0.08)),
    );
    const nextLatency = Math.max(6, prevLatency + jitter);
    appendBoundedObservation(state, service.id, {
      observedAt,
      status: 'available',
      reason: 'responding',
      httpStatus: 200,
      latencyMs: nextLatency,
    });
    currentStatus.latencyMs = nextLatency;
    currentStatus.lastAttempt = new Date(observedAt).toISOString();
  }

  return nextNow;
}

/** Invalidates every cached monitoring query so cards, summaries, charts and timelines refresh. */
export async function invalidateMonitoringQueries(): Promise<void> {
  await invalidate(
    serviceRoutes.status,
    serviceRoutes.uptime,
    serviceRoutes.serviceUptime,
    serviceRoutes.failureDetails,
    monitoring.statusOverview,
    monitoring.latency,
    monitoring.insights,
    incidents.list,
    incidents.updates,
    inbox.list,
    widgetSources.monitoring.summary,
    widgetSources.monitoring.problems,
    widgetSources.monitoring.incidents,
    widgetSources.monitoring.availability,
    widgetSources.monitoring.latency,
    widgetSources.monitoring.maintenance,
  );
}
