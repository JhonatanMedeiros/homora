import { registerMcpTool } from '../../core/mcp-registry.js';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { monitoringSources } from '@homora/widgets';
import { getWidget } from '@homora/widgets/registry';
import { integrationRegistry } from './integration-registry.js';
import { createOnboarding } from '../onboarding/index.js';
import { buildInfo } from '../../core/logger.js';
import { pageWidgetRow } from '../monitoring/index.js';
import type { McpRuntimeContext } from '../agents/index.js';

type Context = Pick<
  McpRuntimeContext,
  'database' | 'options' | 'authorize' | 'unauthorized' | 'failed' | 'result'
>;
const readOnly = { readOnlyHint: true, destructiveHint: false, openWorldHint: false };

/** Monitoring widgets read data an agent already has through these tools. */
const MONITORING_EQUIVALENTS: Record<string, string[]> = {
  [monitoringSources.summary.contract]: ['get_status_overview'],
  [monitoringSources.problems.contract]: ['list_service_status', 'get_monitoring_coverage'],
  [monitoringSources.incidents.contract]: ['list_incidents', 'get_operational_summary'],
  [monitoringSources.availability.contract]: ['get_service_insights'],
  [monitoringSources.latency.contract]: ['get_service_insights'],
  [monitoringSources.serviceTargets.contract]: ['list_services'],
  [monitoringSources.certificates.contract]: ['list_service_status'],
  [monitoringSources.maintenance.contract]: ['list_maintenance'],
  [monitoringSources.connectivity.contract]: ['list_probes', 'list_service_status'],
};

/**
 * A widget configuration as agents see it: addresses keep only their origin, because a feed or
 * calendar address can carry a private token in its path or query.
 */
export function agentWidgetConfig(value: unknown): unknown {
  if (Array.isArray(value)) return value.map((item) => agentWidgetConfig(item));
  if (value && typeof value === 'object')
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, agentWidgetConfig(item)]),
    );
  if (typeof value !== 'string') return value;
  try {
    const url = new URL(value);
    return ['http:', 'https:', 'webcal:'].includes(url.protocol) ? `${url.origin}/` : value;
  } catch {
    // Not an address: plain text is returned as is.
    return value;
  }
}

/**
 * What page widgets and the setup screens show, for agents. Integration data is the same summary
 * the dashboard widget receives; inventories with names and addresses stay in the web UI.
 */
export function registerMcpIntegrationReadTools(server: McpServer, context: Context) {
  registerWidgetData(server, context);
  registerSetupReads(server, context);
}

function findPageWidget(db: Context['database'], id: number) {
  const row = pageWidgetRow.safeParse(
    db
      .prepare(
        'SELECT id,page_id AS pageId,type,name,connection_id AS connectionId,config FROM page_widgets WHERE id=?',
      )
      .get(id),
  );
  if (!row.success) return null;
  const { config, ...widget } = row.data;
  return { ...widget, config: agentWidgetConfig(JSON.parse(config) as unknown) };
}

function registerWidgetData(server: McpServer, context: Context) {
  const { database: db, options, authorize, unauthorized, failed, result } = context;
  registerMcpTool(
    server,
    'get_widget_data',
    {
      scopes: ['widgets:read'],
      description:
        'What a page widget shows, with its configuration (addresses reduced to their origin). Integration widgets return their connection data, like get_integration_status (needs integrations:read); monitoring widgets name the tools that return the same data; widgets that read external sources (weather, feeds, public IP) are not fetched for agents.',
      inputSchema: { pageWidgetId: z.number().int().safe().positive() },
      annotations: { ...readOnly, openWorldHint: true },
    },
    async ({ pageWidgetId }) => {
      if (!authorize('widgets:read')) return unauthorized();
      try {
        const widget = findPageWidget(db, pageWidgetId);
        if (!widget) return failed(new Error('widget-not-found'));
        if (widget.connectionId !== null) {
          if (!authorize('integrations:read')) return unauthorized();
          const data = await options.connections?.connectionData(widget.connectionId);
          return data ? result({ widget, data }) : failed(new Error('connection-not-found'));
        }
        const contract = getWidget(widget.type)?.source?.contract;
        const tools = contract ? MONITORING_EQUIVALENTS[contract] : undefined;
        if (tools) return result({ widget, data: null, equivalentTools: tools });
        // Fetching feeds, weather or addresses on an agent's request would widen outbound access.
        return result({ widget, data: null, reason: contract ? 'external-source' : 'no-data' });
      } catch (error) {
        return failed(error);
      }
    },
  );
}

function registerSetupReads(server: McpServer, context: Context) {
  const { database: db, authorize, unauthorized, failed, result } = context;
  const read = (scope: string, value: () => unknown) => () => {
    if (!authorize(scope)) return unauthorized();
    try {
      return result(value());
    } catch (error) {
      return failed(error);
    }
  };
  registerMcpTool(
    server,
    'list_integration_catalog',
    {
      scopes: ['integrations:read'],
      description:
        'Integration types Homora supports, with the setup fields each one needs. Use it before propose_connection_setup.',
      annotations: readOnly,
    },
    read('integrations:read', () => integrationRegistry.describe()),
  );
  registerMcpTool(
    server,
    'get_onboarding_status',
    {
      scopes: ['services:read'],
      description:
        'The Getting started checklist: each step, whether it is done (derived from real state) or skipped, and whether the person dismissed it.',
      annotations: readOnly,
    },
    read('services:read', () => createOnboarding(db).get()),
  );
  registerMcpTool(
    server,
    'get_homora_version',
    {
      scopes: ['services:read'],
      description:
        'The running Homora version, build commit and release tag. Release notes are not fetched for agents.',
      annotations: readOnly,
    },
    read('services:read', () => buildInfo()),
  );
}
