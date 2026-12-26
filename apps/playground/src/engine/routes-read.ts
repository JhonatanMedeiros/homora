import { findLast } from '@homora/utils';
import { UPTIME_RANGES, type UptimeRange } from '@homora/shared';
import { buildIntegrationCatalog, PLAYGROUND_ONBOARDING } from '../fixtures/shared';
import {
  deriveFailureDetails,
  deriveLatencySeries,
  deriveMonitoringAvailabilityWidget,
  deriveMonitoringIncidentsWidget,
  deriveMonitoringMaintenanceWidget,
  deriveMonitoringProblemsWidget,
  deriveMonitoringSummaryWidget,
  deriveServiceInsights,
  deriveStatusOverview,
  deriveUptimeSummary,
} from './history';
import { errorResponse, jsonResponse, matchPath, parsePositiveId } from './http';
import type { PlaygroundStore } from './store';

const integrationCatalog = buildIntegrationCatalog();

function readRange(params: URLSearchParams): UptimeRange {
  const raw = params.get('range');
  return (UPTIME_RANGES as readonly string[]).includes(raw ?? '') ? (raw as UptimeRange) : '24h';
}

function readWidgetRange(params: URLSearchParams): '24h' | '7d' | '30d' {
  const raw = params.get('range');
  return raw === '7d' || raw === '30d' ? raw : '24h';
}

/** Handles every supported GET route for the browser-only Playground transport. */
export function handleGetRoute(
  store: PlaygroundStore,
  pathname: string,
  searchParams: URLSearchParams,
): Response | null {
  const state = store.getState();
  const now = store.clock.now();

  switch (pathname) {
    case '/api/health':
      return jsonResponse({
        status: 'ok',
        version: '0.11.0-playground',
        releaseTag: null,
        commit: null,
        schemaVersion: null,
        database: 'ok',
        monitor: { status: 'simulated', lastCycleAgeSeconds: 0 },
      });
    case '/api/account':
      return jsonResponse(state.profile);
    case '/api/account/sessions':
      return jsonResponse([]);
    case '/api/appearance':
      return jsonResponse({ appearance: state.appearance });
    case '/api/appearance/custom-css':
      return jsonResponse({ css: '', enabled: false, bytes: 0, version: '0' });
    case '/api/onboarding':
      return jsonResponse(PLAYGROUND_ONBOARDING);
    case '/api/services':
      return jsonResponse(state.services);
    case '/api/service-defaults':
      return jsonResponse({ allowPrivate: state.allowPrivateDefault });
    case '/api/service-status':
      return jsonResponse(state.statuses);
    case '/api/services/uptime': {
      const range = readRange(searchParams);
      const out: Record<number, ReturnType<typeof deriveUptimeSummary>> = {};
      for (const service of state.services) {
        out[service.id] = deriveUptimeSummary(service.id, range, state, now);
      }
      return jsonResponse(out);
    }
    case '/api/groups':
      return jsonResponse(state.groups);
    case '/api/pages':
      return jsonResponse(state.pages);
    case '/api/page-widgets':
      return jsonResponse(state.pageWidgets);
    case '/api/summary-layouts':
      return jsonResponse(state.summaryLayouts);
    case '/api/acknowledgements':
      return jsonResponse(state.acknowledgements);
    case '/api/tags':
      return jsonResponse({ tags: state.tags });
    case '/api/link-types':
      return jsonResponse(state.linkTypes);
    case '/api/service-dependencies':
      return jsonResponse(state.dependencies);
    case '/api/resource-links':
      return jsonResponse(state.resourceLinks);
    case '/api/host-suggestions':
      return jsonResponse({ suggestions: [], unavailableConnections: [] });
    case '/api/status-overview':
      return jsonResponse(deriveStatusOverview(state, now));
    case '/api/monitoring/trust':
      return jsonResponse({ certificates: [], invalid: false });
    case '/api/monitoring/coverage':
      return jsonResponse({
        evaluatedAt: new Date(now).toISOString(),
        total: 0,
        truncated: false,
        items: [],
      });
    case '/api/maintenance':
      return jsonResponse({ windows: state.maintenance });
    case '/api/probes':
      return jsonResponse(state.probes);
    case '/api/heartbeats':
      return jsonResponse(state.heartbeats);
    case '/api/heartbeats/links':
      return jsonResponse(
        state.heartbeats
          .filter((hb) => hb.serviceId !== null)
          .map((hb) => ({
            id: hb.id,
            serviceId: hb.serviceId!,
            name: hb.name,
            status: hb.status,
          })),
      );
    case '/api/integrations/catalog':
      return jsonResponse(integrationCatalog);
    case '/api/connections':
      return jsonResponse(state.connections);
    case '/api/widgets':
      return jsonResponse(state.integrationWidgets);
    case '/api/agents':
      return jsonResponse(state.agents);
    case '/api/proposals':
      return jsonResponse(state.proposals);
    case '/api/proposal-settings':
      return jsonResponse({ ttlMinutes: state.proposalTtlMinutes });
    case '/api/activity':
      return jsonResponse({ events: state.activityEvents, nextBefore: null });
    case '/api/inbox': {
      const unread = state.inboxItems.filter((item) => item.readAt === null).length;
      return jsonResponse({ items: state.inboxItems, unread, nextBefore: null });
    }
    case '/api/capacity/series':
      return jsonResponse({ series: state.capacitySeries });
    case '/api/capacity/imports':
      return jsonResponse({ drafts: [] });
    case '/api/notifications/smtp':
      return jsonResponse(null);
    case '/api/notifications/channels':
      return jsonResponse([]);
    case '/api/alerts/rules':
      return jsonResponse([]);
    case '/api/alerts/groups':
      return jsonResponse([]);
    case '/api/alerts/deliveries':
      return jsonResponse({ deliveries: [], nextBefore: null });
    case '/api/alerts/deliveries/retention':
      return jsonResponse({ retentionDays: 30 });
    case '/api/alerts/silences':
      return jsonResponse([]);
    case '/api/alerts/pause':
      return jsonResponse({ pausedUntil: null });
    case '/api/devices':
      return jsonResponse([]);
    case '/api/public-status/settings':
      return jsonResponse({ enabled: false, title: 'Homora Playground', services: [] });
    case '/api/weather/providers':
      return jsonResponse([
        {
          id: 'open-meteo',
          label: 'Simulated Weather',
          requiresApiKey: false,
          configured: true,
          attribution: 'Simulated local fixture',
        },
      ]);
    case '/api/weather':
      return jsonResponse({
        current: {
          temperature: 21,
          feelsLike: 21,
          humidity: 54,
          windSpeed: 11,
          condition: 'partly-cloudy',
          isDay: true,
        },
        daily: [
          {
            date: new Date(now).toISOString().slice(0, 10),
            tempMin: 16,
            tempMax: 24,
            condition: 'partly-cloudy',
            precipitationProbability: 15,
          },
        ],
        location: {
          latitude: 0,
          longitude: 0,
          name: searchParams.get('name') ?? 'Lab City',
        },
        unit: searchParams.get('unit') === 'fahrenheit' ? 'fahrenheit' : 'celsius',
        provider: { id: 'open-meteo', attribution: 'Simulated local fixture' },
        cache: { fetchedAt: now, expiresAt: now + 900_000, hit: true },
      });
    case '/api/widget-sources/monitoring/summary':
      return jsonResponse(deriveMonitoringSummaryWidget(state, now));
    case '/api/widget-sources/monitoring/problems':
      return jsonResponse(deriveMonitoringProblemsWidget(state, now));
    case '/api/widget-sources/monitoring/incidents':
      return jsonResponse(deriveMonitoringIncidentsWidget(state, now));
    case '/api/widget-sources/monitoring/maintenance':
      return jsonResponse(deriveMonitoringMaintenanceWidget(state, now));
    case '/api/widget-sources/monitoring/availability': {
      const targetId = parsePositiveId(searchParams.get('serviceId') ?? undefined);
      return jsonResponse(
        deriveMonitoringAvailabilityWidget(targetId, readWidgetRange(searchParams), state, now),
      );
    }
    case '/api/widget-sources/monitoring/latency': {
      const range = readWidgetRange(searchParams);
      const targetId = parsePositiveId(searchParams.get('serviceId') ?? undefined);
      const service =
        (targetId ? state.services.find((s) => s.id === targetId) : state.services[0]) ?? null;
      if (!service) return jsonResponse({ generatedAt: now, range, target: null });
      const series = deriveLatencySeries(service.id, range, state, now);
      const status = state.statuses[service.id];
      const latestValid = findLast(
        state.observations[service.id] ?? [],
        (obs) => typeof obs.latencyMs === 'number',
      );
      return jsonResponse({
        generatedAt: now,
        range,
        target: {
          id: service.id,
          name: service.name,
          state:
            status?.status === 'unavailable'
              ? 'down'
              : status?.status === 'available'
                ? 'ok'
                : 'unknown',
          stale: false,
          lastAttempt: status?.lastAttempt ? Date.parse(status.lastAttempt) : null,
          lastValid: latestValid
            ? { observedAt: latestValid.observedAt, latencyMs: latestValid.latencyMs! }
            : null,
          points: series.points.map((pt) => ({ start: pt.start, p50: pt.p50 })),
        },
      });
    }
    case '/api/widget-sources/monitoring/connectivity':
      return jsonResponse({ generatedAt: now, items: [], total: 0 });
    case '/api/widget-sources/monitoring/serviceTargets':
      return jsonResponse([]);
    case '/api/widget-sources/monitoring/certificates':
      return jsonResponse({ generatedAt: now, items: [], total: 0, missingFilter: false });
    case '/api/knowledge/monitors':
      return jsonResponse({ monitors: [] });
    case '/api/knowledge/resolutions':
      return jsonResponse({ resolutions: [], nextCursor: null });
    case '/api/knowledge/undocumented':
      return jsonResponse({ incidents: [] });
    case '/api/knowledge/documented':
      return jsonResponse({ incidentIds: [] });
    case '/api/knowledge/runbooks':
      return jsonResponse({ runbooks: [], nextCursor: null });
    case '/api/knowledge/runs':
      return jsonResponse({ runs: [], nextCursor: null });
    case '/api/knowledge/changes':
      return jsonResponse({ changes: [] });
    case '/api/knowledge/insights': {
      const days = Number(searchParams.get('days') ?? 30) || 30;
      return jsonResponse({
        days,
        from: Math.max(0, now - days * 86_400_000),
        to: now,
        automatic: { resolved: 0, documented: 0 },
        manual: { resolved: 0, documented: 0 },
        recurring: [],
        runs: { total: 0, active: 0, outcomes: {} },
        runbookUsage: [],
        staleRunbooks: [],
        duration: {
          withRun: { count: 0, meanMs: null },
          withoutRun: { count: 0, meanMs: null },
        },
      });
    }
    default:
      break;
  }

  return handleParameterizedGet(store, pathname, searchParams);
}

function handleParameterizedGet(
  store: PlaygroundStore,
  pathname: string,
  searchParams: URLSearchParams,
): Response | null {
  const state = store.getState();
  const now = store.clock.now();

  let match = matchPath('/api/services/:id/status-detail', pathname);
  if (match) {
    const id = parsePositiveId(match.id);
    if (!id || !state.services.some((s) => s.id === id))
      return errorResponse(404, 'service-not-found');
    return jsonResponse(deriveFailureDetails(id, state));
  }

  match = matchPath('/api/services/:id/uptime', pathname);
  if (match) {
    const id = parsePositiveId(match.id);
    if (!id || !state.services.some((s) => s.id === id))
      return errorResponse(404, 'service-not-found');
    return jsonResponse(deriveUptimeSummary(id, readRange(searchParams), state, now));
  }

  match = matchPath('/api/services/:id/latency', pathname);
  if (match) {
    const id = parsePositiveId(match.id);
    if (!id || !state.services.some((s) => s.id === id))
      return errorResponse(404, 'service-not-found');
    return jsonResponse(deriveLatencySeries(id, readRange(searchParams), state, now));
  }

  match = matchPath('/api/services/:id/insights', pathname);
  if (match) {
    const id = parsePositiveId(match.id);
    if (!id || !state.services.some((s) => s.id === id))
      return errorResponse(404, 'service-not-found');
    return jsonResponse(deriveServiceInsights(id, state, now));
  }

  match = matchPath('/api/services/:id/incidents', pathname);
  if (match) {
    const id = parsePositiveId(match.id);
    if (!id || !state.services.some((s) => s.id === id))
      return errorResponse(404, 'service-not-found');
    const items = state.incidents
      .filter((inc) => inc.serviceId === id)
      .sort((a, b) => b.startedAt - a.startedAt);
    return jsonResponse({ incidents: items, nextBefore: null });
  }

  match = matchPath('/api/services/:id/incidents/:incidentId/updates', pathname);
  if (match) {
    const incidentId = parsePositiveId(match.incidentId);
    if (!incidentId) return errorResponse(404, 'incident-not-found');
    return jsonResponse({ updates: state.incidentUpdates[incidentId] ?? [] });
  }

  match = matchPath('/api/services/:id/maintenance', pathname);
  if (match) {
    const id = parsePositiveId(match.id);
    if (!id || !state.services.some((s) => s.id === id))
      return errorResponse(404, 'service-not-found');
    return jsonResponse({ windows: state.maintenance.filter((win) => win.serviceId === id) });
  }

  // Capacity is simulated as current readings only: no history is made up.
  if (matchPath('/api/capacity/series/:id/history', pathname))
    return jsonResponse({ points: [], buckets: [], resolution: 'hour', truncated: false });
  if (matchPath('/api/capacity/series/:id/forecast', pathname))
    return jsonResponse({ status: 'unavailable', reason: 'insufficient' });
  if (matchPath('/api/capacity/series/:id/maintenance-events', pathname))
    return jsonResponse({ events: [] });

  match = matchPath('/api/connections/:id/data', pathname);
  if (match) {
    const id = parsePositiveId(match.id);
    const reading = id ? state.connectionReadings[id] : undefined;
    if (!reading) return errorResponse(404, 'integration-not-found');
    if (reading.state === 'unavailable')
      return errorResponse(502, reading.errorCode ?? 'integration-unreachable');
    return jsonResponse({
      data: reading.data,
      checkedAt: reading.checkedAt ?? new Date(now).toISOString(),
    });
  }

  match = matchPath('/api/connections/:id/guests', pathname);
  if (match) {
    const id = parsePositiveId(match.id);
    const reading = id ? state.hostGuests[id] : undefined;
    if (!reading) return errorResponse(404, 'integration-not-found');
    if (reading.state === 'unavailable')
      return errorResponse(502, reading.errorCode ?? 'integration-unreachable');
    return jsonResponse({
      data: reading.data,
      checkedAt: reading.checkedAt ?? new Date(now).toISOString(),
    });
  }

  match = matchPath('/api/connections/:id/resources', pathname);
  if (match) {
    const id = parsePositiveId(match.id);
    const reading = id ? state.resourceInventories[id] : undefined;
    if (!reading) return errorResponse(404, 'integration-not-found');
    if (reading.state === 'unavailable')
      return errorResponse(502, reading.errorCode ?? 'integration-unreachable');
    return jsonResponse({
      data: reading.data,
      checkedAt: reading.checkedAt ?? new Date(now).toISOString(),
    });
  }

  match = matchPath('/api/heartbeats/:id/events', pathname);
  if (match) {
    const id = parsePositiveId(match.id);
    if (!id) return errorResponse(404, 'not-found');
    return jsonResponse(state.heartbeatHistory[id] ?? []);
  }

  match = matchPath('/api/knowledge/incidents/:incidentId/similar', pathname);
  if (match) {
    return jsonResponse({ items: [] });
  }

  match = matchPath('/api/knowledge/incidents/:incidentId/runbooks', pathname);
  if (match) {
    return jsonResponse({ items: [] });
  }

  match = matchPath('/api/widget-sources/:contract', pathname);
  if (match) {
    return handleWidgetSourceContract(match.contract, now);
  }

  return null;
}

const WIDGET_SOURCE_FIXTURES: Record<string, (now: number) => unknown> = {
  'public-ip': (now) => ({
    ip: '203.0.113.42',
    checkedAt: new Date(now).toISOString(),
  }),
  feed: (now) => ({
    items: [
      {
        title: 'Homelab weekly: clean local monitoring',
        link: 'https://news.homelab.example/local-monitoring',
        publishedAt: new Date(now - 3_600_000).toISOString(),
      },
      {
        title: 'Self-hosting storage checklist',
        link: 'https://news.homelab.example/storage-checklist',
        publishedAt: new Date(now - 7_200_000).toISOString(),
      },
    ],
    checkedAt: new Date(now).toISOString(),
  }),
  'domain-expiry': (now) => ({
    domains: [
      {
        domain: 'homelab.example',
        daysRemaining: 142,
        expiresAt: new Date(now + 142 * 86_400_000).toISOString(),
      },
    ],
    checkedAt: new Date(now).toISOString(),
  }),
};

function handleWidgetSourceContract(contract: string, now: number): Response {
  const builder = Object.hasOwn(WIDGET_SOURCE_FIXTURES, contract)
    ? WIDGET_SOURCE_FIXTURES[contract]
    : undefined;
  if (!builder) return errorResponse(501, 'playground-unsupported');
  return jsonResponse(builder(now));
}
