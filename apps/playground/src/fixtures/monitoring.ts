import type { Service } from '@homora/shared';
import { DAY_MS, HOUR_MS, MINUTE_MS } from '../clock';
import { seedObservations } from '../engine/history';
import type { ScenarioState } from '../types';
import { buildSummaryPageWidgets, createEmptyScenarioBase, recomputePageCounts } from './shared';

const BASE = 5000;
const GB = 1024 ** 3;

/**
 * Monitoring scenario: mixed health states (available, degraded, unavailable, maintenance, and
 * honest unknown with zero checks), standalone probes, heartbeats, and capacity telemetry.
 */
export function buildMonitoringScenario(now: number): ScenarioState {
  const state = createEmptyScenarioBase('monitoring', BASE);
  const pageId = BASE + 1;
  state.pages = [{ id: pageId, name: 'Monitoring', position: 0, groups: 2, widgets: 0 }];
  state.groups = [
    { id: BASE + 10, name: 'Telemetry', position: 0, pageId, columns: null },
    { id: BASE + 11, name: 'Mixed States', position: 1, pageId, columns: null },
  ];

  const services: Service[] = [
    {
      id: BASE + 21,
      name: 'Prometheus',
      url: 'https://prom.mon.example',
      category: 'Telemetry',
      description: 'Healthy time-series collector',
      icon: 'brand:prometheus',
      position: 0,
      allowPrivate: true,
      checkType: 'http',
      checkInterval: 30,
      pinned: true,
      pinnedPosition: 0,
      openTarget: 'new-tab',
    },
    {
      id: BASE + 22,
      name: 'Grafana',
      url: 'https://grafana.mon.example',
      category: 'Telemetry',
      description: 'Healthy visualization portal',
      icon: 'brand:grafana',
      position: 1,
      allowPrivate: true,
      checkType: 'http',
      checkInterval: 30,
      pinned: true,
      pinnedPosition: 1,
      openTarget: 'new-tab',
    },
    {
      id: BASE + 23,
      name: 'Nextcloud',
      url: 'https://cloud.mon.example',
      category: 'Mixed States',
      description: 'Slow response time (degraded threshold demonstration)',
      icon: 'brand:nextcloud',
      position: 0,
      allowPrivate: true,
      checkType: 'http',
      checkInterval: 60,
      pinned: true,
      pinnedPosition: 2,
      openTarget: 'new-tab',
    },
    {
      id: BASE + 24,
      name: 'Backup Target',
      url: 'https://backup.mon.example',
      category: 'Mixed States',
      description: 'Unavailable offsite Borg receiver',
      icon: 'brand:borg',
      position: 1,
      allowPrivate: true,
      checkType: 'tcp',
      checkInterval: 60,
      pinned: false,
      openTarget: 'new-tab',
    },
    {
      id: BASE + 25,
      name: 'Primary Postgres',
      url: 'https://db.mon.example',
      category: 'Mixed States',
      description: 'Currently inside an active maintenance window',
      icon: 'lucide:database',
      position: 2,
      allowPrivate: true,
      checkType: 'tcp',
      checkInterval: 30,
      pinned: false,
      openTarget: 'new-tab',
    },
    {
      id: BASE + 26,
      name: 'Archive Scratch',
      url: 'https://scratch.mon.example',
      category: 'Mixed States',
      description: 'Newly added service with no completed checks yet (honest unknown state)',
      icon: 'lucide:archive',
      position: 3,
      allowPrivate: true,
      checkType: 'http',
      checkInterval: 60,
      pinned: false,
      openTarget: 'new-tab',
    },
  ];
  state.services = services;

  // Healthy services with 7-day history.
  for (const id of [BASE + 21, BASE + 22, BASE + 25]) {
    const obs = seedObservations(now, {
      seed: id,
      count: 64,
      stepMinutes: 60,
      baseLatencyMs: id === BASE + 21 ? 19 : id === BASE + 22 ? 32 : 12,
    });
    state.observations[id] = obs;
    state.statuses[id] = {
      status: 'available',
      reason: 'responding',
      httpStatus: 200,
      latencyMs: obs.at(-1)!.latencyMs ?? 20,
      lastAttempt: new Date(now).toISOString(),
    };
  }

  // Nextcloud: degraded latency (780ms).
  const ncObs = seedObservations(now, {
    seed: BASE + 23,
    count: 64,
    stepMinutes: 45,
    baseLatencyMs: 140,
    slowSteps: [0, 1, 2, 14, 15],
  });
  ncObs.at(-1)!.latencyMs = 780;
  state.observations[BASE + 23] = ncObs;
  state.statuses[BASE + 23] = {
    status: 'available',
    reason: 'responding',
    httpStatus: 200,
    latencyMs: 780,
    lastAttempt: new Date(now).toISOString(),
  };

  // Backup Target: unavailable.
  const bkObs = seedObservations(now, {
    seed: BASE + 24,
    count: 48,
    stepMinutes: 30,
    baseLatencyMs: 65,
    status: 'unavailable',
    reason: 'no-response',
    downSteps: [0, 1, 2],
  });
  state.observations[BASE + 24] = bkObs;
  state.statuses[BASE + 24] = {
    status: 'unavailable',
    reason: 'no-response',
    httpStatus: null,
    latencyMs: null,
    lastAttempt: new Date(now).toISOString(),
  };

  // Archive Scratch: honest unknown state with ZERO observations.
  state.observations[BASE + 26] = [];
  state.statuses[BASE + 26] = {
    status: 'unknown',
    reason: 'unchecked',
    httpStatus: null,
    latencyMs: null,
    lastAttempt: null,
  };

  for (const service of services) {
    state.monitorSettings[service.id] = {
      failureThreshold: 2,
      recoveryThreshold: 1,
      degradedLatencyMs: 500,
    };
  }

  // Active incident on Backup Target + resolved incident on Nextcloud.
  state.incidents = [
    {
      id: BASE + 301,
      serviceId: BASE + 24,
      startedAt: now - 42 * MINUTE_MS,
      endedAt: null,
      reason: 'no-response',
      httpStatus: null,
      failedChecks: 3,
      origin: 'automatic',
    },
    {
      id: BASE + 302,
      serviceId: BASE + 23,
      startedAt: now - 2 * DAY_MS - 25 * MINUTE_MS,
      endedAt: now - 2 * DAY_MS,
      reason: 'error-status',
      httpStatus: 502,
      failedChecks: 4,
      origin: 'automatic',
    },
  ];

  // Active maintenance on Primary Postgres.
  state.maintenance = [
    {
      id: BASE + 351,
      serviceId: BASE + 25,
      startsAt: now - 20 * MINUTE_MS,
      endsAt: now + 70 * MINUTE_MS,
      note: 'Minor version vacuum and reindex window',
    },
  ];

  state.probes = [
    {
      id: BASE + 361,
      name: 'Gateway ICMP',
      address: '192.0.2.1',
      checkType: 'ping',
      checkInterval: 30,
      expectedStatus: null,
      checkMatch: null,
      allowPrivate: true,
      isPublic: false,
      connectivityReference: false,
      agent: null,
    },
    {
      id: BASE + 362,
      name: 'Lab Resolver DNS',
      address: '198.51.100.53:53',
      checkType: 'tcp',
      checkInterval: 60,
      expectedStatus: null,
      checkMatch: null,
      allowPrivate: true,
      isPublic: false,
      connectivityReference: false,
      agent: null,
    },
  ];

  state.heartbeats = [
    {
      id: BASE + 381,
      name: 'Nightly Restic Backup',
      serviceId: BASE + 24,
      schedule: { kind: 'interval', intervalMs: DAY_MS, anchor: now - 14 * DAY_MS },
      isPublic: false,
      requiresToken: true,
      toleranceMs: 30 * MINUTE_MS,
      maxRuntimeMs: HOUR_MS,
      enabled: true,
      nextAt: now + 6 * HOUR_MS,
      nextDeadline: now + 6 * HOUR_MS + 30 * MINUTE_MS,
      status: 'healthy',
      conditions: [],
      conditionsTruncated: false,
      runs: [],
      runsTruncated: false,
      manuallyResolved: false,
      occurrences: { reported: 14, missed: 0, pending: 0 },
    },
    {
      id: BASE + 382,
      name: 'Offsite Snapshot Verify',
      serviceId: null,
      schedule: { kind: 'interval', intervalMs: DAY_MS, anchor: now - 14 * DAY_MS },
      isPublic: false,
      requiresToken: true,
      toleranceMs: 15 * MINUTE_MS,
      maxRuntimeMs: 30 * MINUTE_MS,
      enabled: true,
      nextAt: now + 18 * HOUR_MS,
      nextDeadline: now + 18 * HOUR_MS + 15 * MINUTE_MS,
      status: 'failing',
      conditions: [{ kind: 'missed', startedAt: now - 2 * HOUR_MS, runId: null }],
      conditionsTruncated: false,
      runs: [],
      runsTruncated: false,
      manuallyResolved: false,
      occurrences: { reported: 6, missed: 1, pending: 0 },
    },
  ];

  state.capacitySeries = [
    {
      id: '550e8400-e29b-41d4-a716-446655440001',
      sourceKind: 'integration-host',
      sourceId: 'sim-node-1',
      resourceKey: 'node:lab-nas',
      resourceName: 'lab-nas ZFS Pool',
      metric: 'disk',
      unit: 'bytes',
      intervalMs: 300_000,
      freshness: 'fresh',
      lastAttemptAt: now - 2 * MINUTE_MS,
      severity: 'attention',
      last: {
        observedAt: now - 2 * MINUTE_MS,
        receivedAt: now - 2 * MINUTE_MS,
        used: Math.round(780 * GB),
        total: 1000 * GB,
      },
      policy: null,
      ruleEnabled: false,
      maintenanceServiceId: null,
      maintenanceStatus: 'unconfigured',
    },
  ];

  state.pageWidgets = buildSummaryPageWidgets(pageId, BASE + 200);
  state.pages = recomputePageCounts(state);
  return state;
}
