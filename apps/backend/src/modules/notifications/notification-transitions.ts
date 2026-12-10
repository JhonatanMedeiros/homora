import type { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';
import { notificationStates, serviceMonitorSettings, syncDatabase } from '@homora/db';
import type { IncidentPhase } from '@homora/shared';
import {
  type MonitoringService,
  type ServiceStatus,
  serviceSignature,
} from '../monitoring/index.js';

/** A measured outage or recovery. */
export type CheckNotificationEvent = {
  event: 'down' | 'up';
  // Automatic check events never carried the group, so their webhook body has no `category`.
  service: { id: number; name: string; category?: string };
  status: 'available' | 'unavailable';
  reason:
    | ServiceStatus['reason']
    | 'agent-silent'
    | 'agent-reporting'
    | 'heartbeat-missed'
    | 'heartbeat-runtime'
    | 'heartbeat-failed'
    | 'measurement-unavailable'
    | 'measurement-restored';
  httpStatus: number | null;
  latencyMs: number | null;
  at: string;
  outageDurationMs?: number;
  openingUncertain?: boolean;
  followUp?: {
    kind: 'reminder' | 'escalation';
    step: number;
    occurrence: number;
    incidentId: number;
  };
  /** Set when a remote agent stops or resumes reporting (ADR 0045); `service` then names the agent. */
  agent?: { monitors: number; incidentId?: number };
  measurement?: { incidentId: number; monitors: number };
  producer?: {
    name: string;
    sourceId: string;
    incidentKey: string;
    sequence: number;
    severity: 'info' | 'warning' | 'critical';
  };
};
/** A person opened or resolved a manual incident (ADR 0044); nothing was measured. */
export type ReportNotificationEvent = {
  event: 'reported' | 'reported-resolved';
  service: { id: number; name: string; category?: string };
  status: null;
  reason: 'manual';
  httpStatus: null;
  latencyMs: null;
  at: string;
  phase: IncidentPhase;
  message: string;
  incidentId?: number;
  outageDurationMs?: number;
  openingUncertain?: boolean;
  followUp?: {
    kind: 'reminder' | 'escalation';
    step: number;
    occurrence: number;
    incidentId: number;
  };
};
export type CapacityNotificationEvent = {
  event: 'capacity-attention' | 'capacity-critical' | 'capacity-normal';
  service: { id: number; name: string };
  at: string;
  capacity: {
    eventId: string;
    incidentId: string;
    metric: 'cpu' | 'memory' | 'disk';
    value: number;
    threshold: number;
  };
};
export type NotificationEvent = CheckNotificationEvent | ReportNotificationEvent;
export type TransportNotificationEvent = NotificationEvent | CapacityNotificationEvent;

export type Previous = {
  signature: string;
  attempt: string;
  status: 'available' | 'unavailable' | 'unknown';
  lastDown: number | null;
  notifiedDown: boolean;
  /** Consecutive failed checks in the current streak (anti-flapping); absent in older saved state. */
  failures?: number;
  /** Consecutive successful checks since the last failure while an outage is open. */
  oks?: number;
  outageStartedAt?: number;
};

/** How many consecutive checks must agree before an alert is sent; 1 alerts on the first change. */
export type AlertThresholds = (serviceId: number) => {
  failureThreshold: number;
  recoveryThreshold: number;
};
const immediately: AlertThresholds = () => ({ failureThreshold: 1, recoveryThreshold: 1 });

/** One successful check during an outage; the up alert waits until recovery has held. */
function applyRecovery(state: Previous, recoveryThreshold: number): 'up' | undefined {
  const oks = (state.oks ?? 0) + 1;
  state.oks = oks;
  if (oks < recoveryThreshold) return;
  const event = state.notifiedDown ? 'up' : undefined;
  state.notifiedDown = false;
  state.status = 'available';
  state.failures = 0;
  state.oks = 0;
  return event;
}

/** Ignores repeated publications and preserves the last known status through unknown checks. */
export function createNotificationTransitions(
  cooldownMs = 5 * 60_000,
  initial: Iterable<[number, Previous]> = [],
  thresholds: AlertThresholds = immediately,
) {
  const previous = new Map<number, Previous>(initial);
  return {
    snapshot() {
      return [...previous.entries()];
    },
    observe(
      services: MonitoringService[],
      states: Record<number, ServiceStatus>,
    ): CheckNotificationEvent[] {
      // invalidate() publishes an empty snapshot before checking again; it is not a deletion.
      if (services.length === 0) return [];
      const ids = new Set(services.map(({ id }) => id));
      for (const id of previous.keys()) if (!ids.has(id)) previous.delete(id);
      const events: CheckNotificationEvent[] = [];
      for (const service of services) {
        const current = states[service.id];
        if (!current?.lastAttempt) continue;
        const signature = serviceSignature(service);
        let old = previous.get(service.id);
        if (old?.signature !== signature) old = undefined;
        if (old && current.lastAttempt <= old.attempt) continue;
        const state: Previous = old
          ? { ...old, attempt: current.lastAttempt }
          : {
              signature,
              attempt: current.lastAttempt,
              status: 'unknown',
              lastDown: null,
              notifiedDown: false,
            };
        if (current.status !== 'unknown') {
          let event: 'down' | 'up' | undefined;
          const at = Date.parse(current.lastAttempt);
          const { failureThreshold, recoveryThreshold } = thresholds(service.id);
          if (current.status === 'unavailable') {
            if (state.status !== 'unavailable') state.outageStartedAt = at;
            // State saved before thresholds existed counts an open outage as already past its threshold.
            const failures =
              (state.failures ?? (state.status === 'unavailable' ? failureThreshold : 0)) + 1;
            state.failures = failures;
            state.oks = 0;
            // Only the check that reaches the threshold alerts, so a long outage alerts once.
            if (
              failures === failureThreshold &&
              (state.lastDown === null || at - state.lastDown >= cooldownMs)
            ) {
              event = 'down';
              state.lastDown = at;
              state.notifiedDown = true;
            }
            state.status = 'unavailable';
          } else if (state.status === 'unavailable') {
            event = applyRecovery(state, recoveryThreshold);
          } else {
            state.status = 'available';
            state.failures = 0;
            state.oks = 0;
          }
          if (event)
            events.push({
              event,
              service: { id: service.id, name: service.name },
              status: current.status,
              reason: current.reason,
              httpStatus: current.httpStatus,
              latencyMs: current.latencyMs,
              at: current.lastAttempt,
              ...(event === 'up' &&
              state.outageStartedAt !== undefined &&
              at >= state.outageStartedAt
                ? { outageDurationMs: at - state.outageStartedAt }
                : {}),
            });
        }
        if (state.status === 'available') delete state.outageStartedAt;
        previous.set(service.id, state);
      }
      return events;
    },
  };
}

const stateSchema = z
  .object({
    signature: z.string(),
    attempt: z.string(),
    status: z.enum(['available', 'unavailable', 'unknown']),
    lastDown: z.number().nullable(),
    notifiedDown: z.boolean(),
    failures: z.number().int().nonnegative().optional(),
    oks: z.number().int().nonnegative().optional(),
    outageStartedAt: z.number().optional(),
  })
  .strict();

/** What the last check left behind: each service's notification state and its alert thresholds. */
export function readTransitionState(db: DatabaseSync) {
  const orm = syncDatabase(db);
  const saved = orm
    .select({ service_id: notificationStates.serviceId, state: notificationStates.state })
    .from(notificationStates)
    .all()
    .flatMap((r) => {
      try {
        const parsed = stateSchema.safeParse(JSON.parse(r.state) as unknown);
        return parsed.success ? [[r.service_id, parsed.data] as const] : [];
      } catch {
        // Unreadable saved state counts as "never notified"; the next transition rewrites it.
        return [];
      }
    });
  const limits = new Map(
    orm
      .select({
        service_id: serviceMonitorSettings.serviceId,
        failure_threshold: serviceMonitorSettings.failureThreshold,
        recovery_threshold: serviceMonitorSettings.recoveryThreshold,
      })
      .from(serviceMonitorSettings)
      .all()
      .map((r) => [
        r.service_id,
        { failureThreshold: r.failure_threshold, recoveryThreshold: r.recovery_threshold },
      ]),
  );
  return { saved, limits };
}
