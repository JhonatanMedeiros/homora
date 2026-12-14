import { findLast } from '@homora/utils';
import type {
  Availability,
  Incident,
  LatencySeries,
  MonitorSettings,
  ServiceInsights,
  StatusOverview,
  StatusReason,
  UptimeRange,
  UptimeSummary,
} from '@homora/shared';
import type { FailureDetails } from '@homora/contracts';
import type {
  MonitoringAvailability,
  MonitoringIncidents,
  MonitoringMaintenance,
  MonitoringProblems,
  MonitoringSummary,
} from '@homora/widgets';
import { DAY_MS, HOUR_MS, MINUTE_MS } from '../clock';
import type { ScenarioState, SimulatedObservation } from '../types';

const RANGE_MS: Record<UptimeRange, number> = {
  '24h': DAY_MS,
  '7d': 7 * DAY_MS,
  '30d': 30 * DAY_MS,
};

const RANGE_BUCKETS: Record<UptimeRange, number> = {
  '24h': 24,
  '7d': 28,
  '30d': 30,
};

const DEFAULT_MONITOR: MonitorSettings = {
  failureThreshold: 2,
  recoveryThreshold: 1,
  degradedLatencyMs: 600,
};

/** Deterministic integer hash so seeded observation jitter never depends on Math.random(). */
export function seededJitter(seed: number, step: number, spread: number): number {
  const value = Math.sin(seed * 12.9898 + step * 78.233) * 43758.5453;
  const frac = value - Math.floor(value);
  return Math.round((frac - 0.5) * 2 * spread);
}

/**
 * Generates deterministic historical observations relative to `now` for a fixture service.
 * Never used for visitor-created services (those begin with empty history).
 */
export function seedObservations(
  now: number,
  options: {
    seed: number;
    count?: number;
    stepMinutes?: number;
    baseLatencyMs: number;
    spreadMs?: number;
    status?: Availability;
    reason?: StatusReason;
    httpStatus?: number | null;
    downSteps?: number[];
    slowSteps?: number[];
  },
): SimulatedObservation[] {
  const count = options.count ?? 48;
  const stepMs = (options.stepMinutes ?? 30) * MINUTE_MS;
  const down = new Set(options.downSteps ?? []);
  const slow = new Set(options.slowSteps ?? []);
  const list: SimulatedObservation[] = [];

  for (let index = count - 1; index >= 0; index -= 1) {
    const observedAt = now - index * stepMs;
    const isLatest = index === 0;
    if (down.has(index) || (isLatest && options.status === 'unavailable')) {
      list.push({
        observedAt,
        status: 'unavailable',
        reason: options.reason ?? 'no-response',
        httpStatus: options.httpStatus ?? null,
        latencyMs: null,
      });
      continue;
    }
    const base = slow.has(index) ? Math.max(options.baseLatencyMs * 4, 820) : options.baseLatencyMs;
    const latencyMs = Math.max(
      4,
      base +
        seededJitter(options.seed, index, options.spreadMs ?? Math.max(6, Math.round(base * 0.2))),
    );
    list.push({
      observedAt,
      status: isLatest && options.status ? options.status : 'available',
      reason: 'responding',
      httpStatus: 200,
      latencyMs,
    });
  }
  return list;
}

function percentile(sorted: number[], p: number): number | null {
  if (sorted.length === 0) return null;
  const index = Math.min(sorted.length - 1, Math.floor((sorted.length - 1) * p));
  return sorted[index] ?? null;
}

export function deriveUptimeSummary(
  serviceId: number,
  range: UptimeRange,
  state: ScenarioState,
  now: number,
): UptimeSummary {
  const all = state.observations[serviceId] ?? [];
  const spanMs = RANGE_MS[range];
  const bucketCount = RANGE_BUCKETS[range];
  const bucketMs = Math.floor(spanMs / bucketCount);
  const start = now - spanMs;
  const inRange = all.filter((obs) => obs.observedAt >= start && obs.observedAt <= now);

  if (inRange.length === 0) {
    return {
      range,
      uptimePct: null,
      checks: 0,
      downChecks: 0,
      unknownChecks: 0,
      lastLatencyMs: null,
      previousUptimePct: null,
      p95LatencyMs: null,
      reconfigured: false,
      buckets: Array.from({ length: bucketCount }, (_, i) => ({
        start: new Date(start + i * bucketMs).toISOString(),
        status: 'unknown' as const,
        checks: 0,
        avgLatencyMs: null,
      })),
    };
  }

  let upChecks = 0;
  let downChecks = 0;
  let unknownChecks = 0;
  const latencies: number[] = [];

  const buckets = Array.from({ length: bucketCount }, (_, i) => {
    const bStart = start + i * bucketMs;
    const bEnd = i === bucketCount - 1 ? now + 1 : bStart + bucketMs;
    const items = inRange.filter((obs) => obs.observedAt >= bStart && obs.observedAt < bEnd);
    let bUp = 0;
    let bDown = 0;
    let bLatSum = 0;
    let bLatCount = 0;
    let lastReason: string | undefined;
    let lastHttp: number | null = null;
    for (const obs of items) {
      if (obs.status === 'available') {
        bUp += 1;
        upChecks += 1;
      } else if (obs.status === 'unavailable') {
        bDown += 1;
        downChecks += 1;
        lastReason = obs.reason;
        lastHttp = obs.httpStatus ?? null;
      } else {
        unknownChecks += 1;
      }
      if (typeof obs.latencyMs === 'number') {
        bLatSum += obs.latencyMs;
        bLatCount += 1;
        latencies.push(obs.latencyMs);
      }
    }
    const status: 'up' | 'down' | 'partial' | 'unknown' =
      items.length === 0
        ? 'unknown'
        : bDown === 0 && bUp > 0
          ? 'up'
          : bUp === 0 && bDown > 0
            ? 'down'
            : bUp > 0 && bDown > 0
              ? 'partial'
              : 'unknown';
    const bucket: UptimeSummary['buckets'][number] = {
      start: new Date(bStart).toISOString(),
      status,
      checks: items.length,
      avgLatencyMs: bLatCount > 0 ? Math.round(bLatSum / bLatCount) : null,
    };
    if (lastReason) bucket.reason = lastReason;
    if (lastHttp !== null) bucket.httpStatus = lastHttp;
    return bucket;
  });

  const measured = upChecks + downChecks;
  const sortedLatencies = [...latencies].sort((a, b) => a - b);
  const latestWithLatency = findLast(inRange, (obs) => typeof obs.latencyMs === 'number');

  return {
    range,
    uptimePct: measured > 0 ? Math.round((upChecks / measured) * 1000) / 10 : null,
    checks: inRange.length,
    downChecks,
    unknownChecks,
    lastLatencyMs: latestWithLatency?.latencyMs ?? null,
    previousUptimePct:
      measured > 0 ? Math.min(100, Math.round((upChecks / measured) * 1000) / 10) : null,
    p95LatencyMs: percentile(sortedLatencies, 0.95),
    reconfigured: false,
    buckets,
  };
}

export function deriveLatencySeries(
  serviceId: number,
  range: UptimeRange,
  state: ScenarioState,
  now: number,
): LatencySeries {
  const all = state.observations[serviceId] ?? [];
  const spanMs = RANGE_MS[range];
  const bucketCount = RANGE_BUCKETS[range];
  const bucketMs = Math.floor(spanMs / bucketCount);
  const start = now - spanMs;
  const inRange = all.filter((obs) => obs.observedAt >= start && obs.observedAt <= now);

  const allLatencies: number[] = [];
  const points = Array.from({ length: bucketCount }, (_, i) => {
    const bStart = start + i * bucketMs;
    const bEnd = i === bucketCount - 1 ? now + 1 : bStart + bucketMs;
    const items = inRange.filter((obs) => obs.observedAt >= bStart && obs.observedAt < bEnd);
    const lats = items
      .map((obs) => obs.latencyMs)
      .filter((value): value is number => typeof value === 'number')
      .sort((a, b) => a - b);
    allLatencies.push(...lats);
    return {
      start: bStart,
      p50: percentile(lats, 0.5),
      p95: percentile(lats, 0.95),
      max: lats.at(-1) ?? null,
      checks: items.length,
    };
  });

  const sortedAll = [...allLatencies].sort((a, b) => a - b);
  return {
    range,
    bucketMs,
    start,
    points,
    p50: percentile(sortedAll, 0.5),
    p95: percentile(sortedAll, 0.95),
    max: sortedAll.at(-1) ?? null,
  };
}

export function deriveServiceInsights(
  serviceId: number,
  state: ScenarioState,
  now: number,
): ServiceInsights {
  const all = state.observations[serviceId] ?? [];
  const heatMap = new Map<number, { hour: number; up: number; down: number; unknown: number }>();
  const reasonsMap = new Map<
    string,
    { reason: string; httpStatus: number | null; count: number }
  >();

  for (const obs of all) {
    const hour = Math.floor(obs.observedAt / HOUR_MS) * HOUR_MS;
    const slot = heatMap.get(hour) ?? { hour, up: 0, down: 0, unknown: 0 };
    if (obs.status === 'available') slot.up += 1;
    else if (obs.status === 'unavailable') {
      slot.down += 1;
      const reason = obs.reason ?? 'no-response';
      const key = `${reason}:${obs.httpStatus ?? ''}`;
      const existing = reasonsMap.get(key) ?? {
        reason,
        httpStatus: obs.httpStatus ?? null,
        count: 0,
      };
      existing.count += 1;
      reasonsMap.set(key, existing);
    } else {
      slot.unknown += 1;
    }
    heatMap.set(hour, slot);
  }

  return {
    generatedAt: now,
    heat: [...heatMap.values()].sort((a, b) => a.hour - b.hour).slice(-48),
    reasons: [...reasonsMap.values()].sort((a, b) => b.count - a.count),
    recent: [...all]
      .sort((a, b) => b.observedAt - a.observedAt)
      .slice(0, 20)
      .map((obs) => ({
        observedAt: obs.observedAt,
        status: obs.status,
        reason: obs.reason ?? (obs.status === 'available' ? 'responding' : 'unchecked'),
        httpStatus: obs.httpStatus ?? null,
        latencyMs: obs.latencyMs ?? null,
      })),
  };
}

export function deriveFailureDetails(serviceId: number, state: ScenarioState): FailureDetails {
  const all = [...(state.observations[serviceId] ?? [])].sort(
    (a, b) => b.observedAt - a.observedAt,
  );
  const open = state.incidents.find((inc) => inc.serviceId === serviceId && inc.endedAt === null);
  const lastOk = all.find((obs) => obs.status === 'available');
  const recent = all.slice(0, 10).map((obs) => ({
    status: obs.status,
    reason: obs.reason,
    httpStatus: obs.httpStatus ?? null,
    latencyMs: obs.latencyMs ?? null,
    observedAt: obs.observedAt,
  }));
  return {
    recent,
    failingSince: open?.startedAt ?? null,
    failingSinceIsApproximate: false,
    lastSuccess: lastOk
      ? { observedAt: lastOk.observedAt, latencyMs: lastOk.latencyMs ?? null }
      : null,
  };
}

export function deriveStatusOverview(state: ScenarioState, now: number): StatusOverview {
  const open: Record<number, Incident> = {};
  for (const incident of state.incidents) {
    if (incident.endedAt === null) open[incident.serviceId] = incident;
  }
  const sevenDaysAgo = now - 7 * DAY_MS;
  const fourteenDaysAgo = now - 14 * DAY_MS;
  const incidents7d = state.incidents.filter((inc) => inc.startedAt >= sevenDaysAgo).length;
  const incidentsPrevious7d = state.incidents.filter(
    (inc) => inc.startedAt >= fourteenDaysAgo && inc.startedAt < sevenDaysAgo,
  ).length;
  const resolved = state.incidents.filter((inc) => inc.endedAt !== null);
  const mttrMs =
    resolved.length > 0
      ? Math.round(
          resolved.reduce((sum, inc) => sum + ((inc.endedAt ?? inc.startedAt) - inc.startedAt), 0) /
            resolved.length,
        )
      : null;

  let totalUp = 0;
  let totalMeasured = 0;
  for (const service of state.services) {
    const obs = state.observations[service.id] ?? [];
    for (const item of obs) {
      if (item.status === 'available') {
        totalUp += 1;
        totalMeasured += 1;
      } else if (item.status === 'unavailable') {
        totalMeasured += 1;
      }
    }
  }

  return {
    generatedAt: new Date(now).toISOString(),
    settings: { ...state.monitorSettings },
    measurement: null,
    open,
    incidents7d,
    incidentsPrevious7d,
    mttrMs,
    longestCleanMs: Object.keys(open).length > 0 ? 0 : 3 * DAY_MS,
    sla: {
      targetPct: 99.5,
      actualPct: totalMeasured > 0 ? Math.round((totalUp / totalMeasured) * 1000) / 10 : null,
    },
  };
}

function classifyServiceState(
  serviceId: number,
  state: ScenarioState,
  now: number,
): 'down' | 'degraded' | 'ok' | 'maintenance' | 'blocked' | 'unknown' {
  const activeMaint = state.maintenance.some(
    (win) => win.serviceId === serviceId && win.startsAt <= now && win.endsAt >= now,
  );
  if (activeMaint) return 'maintenance';
  const status = state.statuses[serviceId];
  if (!status || status.status === 'unknown') return 'unknown';
  if (status.status === 'unavailable') return 'down';
  const monitor = state.monitorSettings[serviceId] ?? DEFAULT_MONITOR;
  if (
    monitor.degradedLatencyMs &&
    typeof status.latencyMs === 'number' &&
    status.latencyMs >= monitor.degradedLatencyMs
  ) {
    return 'degraded';
  }
  return 'ok';
}

export function deriveMonitoringSummaryWidget(
  state: ScenarioState,
  now: number,
): MonitoringSummary {
  const counts = { down: 0, degraded: 0, ok: 0, maintenance: 0, blocked: 0, unknown: 0 };
  for (const service of state.services) {
    const kind = classifyServiceState(service.id, state, now);
    counts[kind] += 1;
  }
  return {
    generatedAt: now,
    counts,
    stale: 0,
    measurementFailure: false,
  };
}

export function deriveMonitoringProblemsWidget(
  state: ScenarioState,
  now: number,
): MonitoringProblems {
  const items: MonitoringProblems['items'] = [];
  for (const service of state.services) {
    const kind = classifyServiceState(service.id, state, now);
    if (kind !== 'down' && kind !== 'degraded') continue;
    const status = state.statuses[service.id];
    const open = state.incidents.find(
      (inc) => inc.serviceId === service.id && inc.endedAt === null,
    );
    items.push({
      id: service.id,
      name: service.name,
      state: kind,
      lastAttempt: status?.lastAttempt ? Date.parse(status.lastAttempt) : null,
      stale: false,
      latencyMs: status?.latencyMs ?? null,
      since: open?.startedAt ?? null,
      reason: status?.reason ?? null,
      httpStatus: status?.httpStatus ?? null,
      isService: true,
    });
  }
  return {
    generatedAt: now,
    items: items.slice(0, 50),
    truncated: items.length > 50,
    total: items.length,
    unmeasured: state.services.filter(
      (s) => !state.statuses[s.id] || state.statuses[s.id]?.status === 'unknown',
    ).length,
  };
}

export function deriveMonitoringIncidentsWidget(
  state: ScenarioState,
  now: number,
  periodDays = 7,
): MonitoringIncidents {
  const cutoff = now - periodDays * DAY_MS;
  const serviceName = new Map(state.services.map((s) => [s.id, s.name]));
  const items = state.incidents
    .filter((inc) => inc.startedAt >= cutoff || inc.endedAt === null)
    .sort((a, b) => b.startedAt - a.startedAt)
    .slice(0, 50)
    .map((inc) => ({
      id: inc.id,
      monitorId: inc.serviceId,
      name: serviceName.get(inc.serviceId) ?? `Service #${inc.serviceId}`,
      startedAt: inc.startedAt,
      endedAt: inc.endedAt,
      reason: (inc.reason === 'manual'
        ? 'manual'
        : 'unreachable') as MonitoringIncidents['items'][number]['reason'],
      httpStatus: inc.httpStatus,
      hasService: serviceName.has(inc.serviceId),
    }));
  return {
    generatedAt: now,
    periodDays,
    items,
    truncated: false,
  };
}

export function deriveMonitoringMaintenanceWidget(
  state: ScenarioState,
  now: number,
): MonitoringMaintenance {
  const serviceName = new Map(state.services.map((s) => [s.id, s.name]));
  const upcoming = state.maintenance
    .filter((win) => win.endsAt >= now)
    .sort((a, b) => a.startsAt - b.startsAt);
  return {
    generatedAt: now,
    total: upcoming.length,
    items: upcoming.slice(0, 50).map((win) => ({
      id: win.id,
      monitorId: win.serviceId,
      name: serviceName.get(win.serviceId) ?? `Service #${win.serviceId}`,
      startsAt: win.startsAt,
      endsAt: win.endsAt,
      hasService: serviceName.has(win.serviceId),
    })),
  };
}

export function deriveMonitoringAvailabilityWidget(
  serviceId: number | null,
  range: '24h' | '7d' | '30d',
  state: ScenarioState,
  now: number,
): MonitoringAvailability {
  const service =
    (serviceId ? state.services.find((s) => s.id === serviceId) : state.services[0]) ?? null;
  if (!service) return { generatedAt: now, range, target: null };
  const summary = deriveUptimeSummary(service.id, range, state, now);
  const status = state.statuses[service.id];
  return {
    generatedAt: now,
    range,
    target: {
      id: service.id,
      name: service.name,
      isService: true,
      state: classifyServiceState(service.id, state, now),
      lastAttempt: status?.lastAttempt ? Date.parse(status.lastAttempt) : null,
      stale: false,
      uptimePct: summary.uptimePct,
      checks: summary.checks,
      upChecks: Math.max(0, summary.checks - summary.downChecks - summary.unknownChecks),
      downChecks: summary.downChecks,
      unknownChecks: summary.unknownChecks,
      minChecks: 4,
      reconfigured: false,
      buckets: summary.buckets.map((bucket) => ({
        start: bucket.start,
        status: bucket.status,
        checks: bucket.checks ?? 0,
      })),
    },
  };
}
