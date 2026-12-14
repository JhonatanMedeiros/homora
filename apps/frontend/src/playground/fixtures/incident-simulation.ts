import type { Service } from '@homora/shared';
import { HOUR_MS, MINUTE_MS } from '../clock';
import { seedObservations } from '../engine/history';
import type { ScenarioState } from '../types';
import { buildSummaryPageWidgets, createEmptyScenarioBase, recomputePageCounts } from './shared';

const BASE = 4000;

/**
 * Incident Simulation scenario: an active outage on `Core DNS` with a degraded storage node,
 * cascading dependent services, live incident timeline updates, and an alert inbox item.
 */
export function buildIncidentSimulation(now: number): ScenarioState {
  const state = createEmptyScenarioBase('incident-simulation', BASE);
  const pageId = BASE + 1;
  state.pages = [{ id: pageId, name: 'Operations', position: 0, groups: 2, widgets: 0 }];
  state.groups = [
    { id: BASE + 10, name: 'Critical Path', position: 0, pageId, columns: null },
    { id: BASE + 11, name: 'Dependent Apps', position: 1, pageId, columns: null },
  ];

  const services: Service[] = [
    {
      id: BASE + 21,
      name: 'Core DNS',
      url: 'https://dns.ops.example',
      category: 'Critical Path',
      description: 'Authoritative internal DNS resolver',
      icon: 'brand:adguard-home',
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
      name: 'Media Vault NAS',
      url: 'https://nas.ops.example',
      category: 'Critical Path',
      description: 'Primary NFS pool experiencing high I/O latency',
      icon: 'brand:truenas',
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
      name: 'Reverse Proxy',
      url: 'https://proxy.ops.example',
      category: 'Critical Path',
      description: 'Ingress router for internal services',
      icon: 'brand:caddy',
      position: 2,
      allowPrivate: true,
      checkType: 'http',
      checkInterval: 30,
      pinned: false,
      openTarget: 'new-tab',
    },
    {
      id: BASE + 24,
      name: 'Jellyfin',
      url: 'https://stream.ops.example',
      category: 'Dependent Apps',
      description: 'Streaming frontend relying on Core DNS and NAS',
      icon: 'brand:jellyfin',
      position: 0,
      allowPrivate: true,
      checkType: 'http',
      checkInterval: 60,
      pinned: true,
      pinnedPosition: 2,
      openTarget: 'new-tab',
    },
    {
      id: BASE + 25,
      name: 'Immich',
      url: 'https://photos.ops.example',
      category: 'Dependent Apps',
      description: 'Photo archive impacted by NAS slowdown',
      icon: 'brand:immich',
      position: 1,
      allowPrivate: true,
      checkType: 'http',
      checkInterval: 60,
      pinned: false,
      openTarget: 'new-tab',
    },
  ];
  state.services = services;

  state.dependencies = [
    { serviceId: BASE + 23, dependsOnId: BASE + 21 },
    { serviceId: BASE + 24, dependsOnId: BASE + 21 },
    { serviceId: BASE + 24, dependsOnId: BASE + 22 },
    { serviceId: BASE + 25, dependsOnId: BASE + 22 },
  ];

  // Core DNS: currently unavailable (down for the last 3 checks).
  const dnsObs = seedObservations(now, {
    seed: BASE + 21,
    stepMinutes: 6,
    baseLatencyMs: 16,
    status: 'unavailable',
    reason: 'no-response',
    downSteps: [0, 1, 2],
  });
  state.observations[BASE + 21] = dnsObs;
  state.statuses[BASE + 21] = {
    status: 'unavailable',
    reason: 'no-response',
    httpStatus: null,
    latencyMs: null,
    lastAttempt: new Date(now).toISOString(),
  };

  // Media Vault NAS: degraded latency (940 ms > 500 ms threshold).
  const nasObs = seedObservations(now, {
    seed: BASE + 22,
    stepMinutes: 10,
    baseLatencyMs: 42,
    slowSteps: [0, 1, 2],
  });
  const nasLatest = nasObs.at(-1)!;
  nasLatest.latencyMs = 940;
  state.observations[BASE + 22] = nasObs;
  state.statuses[BASE + 22] = {
    status: 'available',
    reason: 'responding',
    httpStatus: 200,
    latencyMs: 940,
    lastAttempt: new Date(now).toISOString(),
  };

  // Reverse Proxy: healthy.
  const proxyObs = seedObservations(now, { seed: BASE + 23, baseLatencyMs: 22 });
  state.observations[BASE + 23] = proxyObs;
  state.statuses[BASE + 23] = {
    status: 'available',
    reason: 'responding',
    httpStatus: 200,
    latencyMs: proxyObs.at(-1)!.latencyMs ?? 22,
    lastAttempt: new Date(now).toISOString(),
  };

  // Jellyfin: unavailable downstream of Core DNS (HTTP 503).
  const jfObs = seedObservations(now, {
    seed: BASE + 24,
    stepMinutes: 6,
    baseLatencyMs: 36,
    status: 'unavailable',
    reason: 'error-status',
    httpStatus: 503,
    downSteps: [0, 1],
  });
  state.observations[BASE + 24] = jfObs;
  state.statuses[BASE + 24] = {
    status: 'unavailable',
    reason: 'error-status',
    httpStatus: 503,
    latencyMs: null,
    lastAttempt: new Date(now).toISOString(),
  };

  // Immich: degraded latency (680 ms).
  const immichObs = seedObservations(now, {
    seed: BASE + 25,
    stepMinutes: 10,
    baseLatencyMs: 55,
    slowSteps: [0, 1],
  });
  immichObs.at(-1)!.latencyMs = 680;
  state.observations[BASE + 25] = immichObs;
  state.statuses[BASE + 25] = {
    status: 'available',
    reason: 'responding',
    httpStatus: 200,
    latencyMs: 680,
    lastAttempt: new Date(now).toISOString(),
  };

  for (const service of services) {
    state.monitorSettings[service.id] = {
      failureThreshold: 2,
      recoveryThreshold: 1,
      degradedLatencyMs: 500,
    };
  }

  const dnsIncidentId = BASE + 301;
  const jfIncidentId = BASE + 302;
  state.incidents = [
    {
      id: dnsIncidentId,
      serviceId: BASE + 21,
      startedAt: now - 18 * MINUTE_MS,
      endedAt: null,
      reason: 'no-response',
      httpStatus: null,
      failedChecks: 3,
      origin: 'automatic',
    },
    {
      id: jfIncidentId,
      serviceId: BASE + 24,
      startedAt: now - 12 * MINUTE_MS,
      endedAt: null,
      reason: 'error-status',
      httpStatus: 503,
      failedChecks: 2,
      origin: 'automatic',
    },
  ];

  state.incidentUpdates[dnsIncidentId] = [
    {
      id: BASE + 311,
      incidentId: dnsIncidentId,
      phase: 'investigating',
      message: 'Unbound upstream forwarder stopped answering on 192.0.2.53.',
      isPublic: false,
      author: { kind: 'user', name: 'Alex Rivera' },
      createdAt: now - 14 * MINUTE_MS,
      editedAt: null,
      deletable: true,
    },
    {
      id: BASE + 312,
      incidentId: dnsIncidentId,
      phase: 'identified',
      message: 'Stale cache lock detected after overnight blocklist refresh.',
      isPublic: false,
      author: { kind: 'user', name: 'Alex Rivera' },
      createdAt: now - 6 * MINUTE_MS,
      editedAt: null,
      deletable: true,
    },
  ];

  state.maintenance = [
    {
      id: BASE + 351,
      serviceId: BASE + 22,
      startsAt: now + 2 * HOUR_MS,
      endsAt: now + 4 * HOUR_MS,
      note: 'Scheduled ZFS scrub and drive firmware check',
    },
  ];

  state.inboxItems = [
    {
      id: BASE + 371,
      kind: 'incident-opened',
      title: 'Core DNS is unavailable',
      body: 'No response for 18 minutes (3 failed checks).',
      serviceId: BASE + 21,
      probe: false,
      proposalId: null,
      createdAt: now - 18 * MINUTE_MS,
      readAt: null,
    },
    {
      id: BASE + 372,
      kind: 'incident-opened',
      title: 'Jellyfin returned HTTP 503',
      body: 'Downstream impact likely tied to Core DNS.',
      serviceId: BASE + 24,
      probe: false,
      proposalId: null,
      createdAt: now - 12 * MINUTE_MS,
      readAt: null,
    },
  ];

  state.pageWidgets = buildSummaryPageWidgets(pageId, BASE + 200);
  state.pages = recomputePageCounts(state);
  return state;
}
