import { registerMcpTool } from '../../core/mcp-registry.js';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { monitoringCoverage } from './coverage/index.js';
import { createIncidentStore } from './incidents/index.js';
import { createObservationStore } from './observations.js';
import { operationalSummary } from './operational/index.js';
import { createServiceAttention } from '../services/index.js';
import type { McpToolContext } from '../agents/index.js';

type Context = Pick<
  McpToolContext,
  'database' | 'authorize' | 'unauthorized' | 'failed' | 'result'
>;
const readOnly = { readOnlyHint: true, destructiveHint: false, openWorldHint: false };

/**
 * Monitoring reads that the Home and service detail screens already show. Every response is an
 * explicit projection: no addresses, raw responses or maintenance notes.
 */
export function registerMcpMonitoringReadTools(server: McpServer, context: Context) {
  registerOperationalSummary(server, context);
  registerCoverage(server, context);
  registerInsights(server, context);
  registerAcknowledgements(server, context);
}

function registerOperationalSummary(server: McpServer, context: Context) {
  const { database: db, authorize, unauthorized, failed, result } = context;
  registerMcpTool(
    server,
    'get_operational_summary',
    {
      scopes: ['incidents:read'],
      description:
        'Incidents opened and recovered in the last 24 hours or 7 days, with counts per monitor. Never claims complete coverage.',
      inputSchema: { range: z.enum(['24h', '7d']).optional() },
      annotations: readOnly,
    },
    ({ range = '24h' }) => {
      if (!authorize('incidents:read')) return unauthorized();
      try {
        return result(operationalSummary(db, range));
      } catch (error) {
        return failed(error);
      }
    },
  );
}

function registerCoverage(server: McpServer, context: Context) {
  const { database: db, authorize, unauthorized, failed, result } = context;
  registerMcpTool(
    server,
    'get_monitoring_coverage',
    {
      scopes: ['services:read'],
      description:
        'Monitors whose state cannot be trusted right now: no target, stale, unknown, blocked destination or in maintenance. Use it to find what needs a check.',
      annotations: readOnly,
    },
    () => {
      if (!authorize('services:read')) return unauthorized();
      try {
        const coverage = monitoringCoverage(db);
        // Standalone monitors belong to probes:read; a services-only token sees only cards.
        const probes = Boolean(authorize('probes:read'));
        return result({
          ...coverage,
          items: coverage.items.filter((item) => probes || item.kind === 'service'),
        });
      } catch (error) {
        return failed(error);
      }
    },
  );
}

function insightsOf(db: Context['database'], serviceId: number, range: '24h' | '7d' | '30d') {
  const observations = createObservationStore(db);
  const now = Date.now();
  const uptime = observations.uptime(range, now, serviceId)[serviceId];
  const latency = observations.latency(serviceId, range, now);
  const detail = observations.detail(serviceId, now);
  const insights = observations.insights(serviceId, now);
  return {
    serviceId,
    range,
    uptime: uptime
      ? {
          uptimePct: uptime.uptimePct,
          previousUptimePct: uptime.previousUptimePct ?? null,
          checks: uptime.checks,
          downChecks: uptime.downChecks,
          unknownChecks: uptime.unknownChecks,
          reconfigured: uptime.reconfigured,
        }
      : null,
    latencyMs: { p50: latency.p50, p95: latency.p95, max: latency.max },
    failingSince: detail.failingSince,
    failingSinceIsApproximate: detail.failingSinceIsApproximate,
    lastSuccess: detail.lastSuccess,
    failureReasons: insights.reasons,
    recentChecks: insights.recent,
    settings: createIncidentStore(db).settingsOf(serviceId),
  };
}

function registerInsights(server: McpServer, context: Context) {
  const { database: db, authorize, unauthorized, failed, result } = context;
  registerMcpTool(
    server,
    'get_service_insights',
    {
      scopes: ['services:read'],
      description:
        'Availability, latency percentiles, failure reasons, current failing streak and alert thresholds of one service or probe for 24h, 7d or 30d.',
      inputSchema: {
        serviceId: z.number().int().safe().positive(),
        range: z.enum(['24h', '7d', '30d']).optional(),
      },
      annotations: readOnly,
    },
    ({ serviceId, range = '24h' }) => {
      if (!authorize('services:read')) return unauthorized();
      try {
        if (!createIncidentStore(db).serviceExists(serviceId))
          return failed(new Error('service-not-found'));
        return result(insightsOf(db, serviceId, range));
      } catch (error) {
        return failed(error);
      }
    },
  );
}

function registerAcknowledgements(server: McpServer, context: Context) {
  const { database: db, authorize, unauthorized, failed, result } = context;
  registerMcpTool(
    server,
    'list_acknowledgements',
    {
      scopes: ['incidents:read'],
      description:
        'Monitors whose alert a person acknowledged or muted, with the incident and mute end (epoch milliseconds).',
      annotations: readOnly,
    },
    () => {
      if (!authorize('incidents:read')) return unauthorized();
      try {
        return result(
          Object.entries(createServiceAttention(db).list()).map(([serviceId, value]) => ({
            serviceId: Number(serviceId),
            incidentId: value.incidentId,
            acknowledgedAt: value.acknowledgedAt,
            mutedUntil: value.mutedUntil,
          })),
        );
      } catch (error) {
        return failed(error);
      }
    },
  );
}
