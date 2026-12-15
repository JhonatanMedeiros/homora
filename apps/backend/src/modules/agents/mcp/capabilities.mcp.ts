import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { AGENT_SCOPES } from '@homora/contracts';
import { integrationTools } from '@homora/integrations/backend/mcp';
import type { McpRuntimeContext } from './tool-context.js';
import { CONFIGURATION_TOOLS } from './configuration-proposals.mcp.js';

export function registerMcpCapabilitiesTool(
  server: McpServer,
  context: Pick<
    McpRuntimeContext,
    | 'authorize'
    | 'unauthorized'
    | 'result'
    | 'proposalAuthor'
    | 'options'
    | 'dockerPush'
    | 'publicStatusEnabled'
  >,
) {
  const {
    authorize,
    unauthorized,
    result,
    proposalAuthor,
    options,
    dockerPush,
    publicStatusEnabled,
  } = context;
  server.registerTool(
    'get_homora_capabilities',
    {
      title: 'Capacidades',
      description: 'Lista os escopos autorizados e ferramentas disponíveis para esta identidade.',
      annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
    },
    async () => {
      const scopes = AGENT_SCOPES.filter((scope) => authorize(scope));
      if (scopes.length === 0) return unauthorized();
      const granted = new Set<string>(scopes);
      const remoteSources = dockerPush.countActive();
      const definitions: Array<{ name: string; scopes: string[]; enabled?: boolean }> = [
        { name: 'get_homora_capabilities', scopes: [] },
        ...[
          'list_services',
          'list_trusted_ca',
          'get_status_overview',
          'list_tags',
          'list_pins',
          'list_link_types',
          'get_public_status',
          'get_service',
          'list_pages',
          'list_groups',
          'list_service_status',
          'get_group',
          'list_group_services',
          'get_service_status',
          'search',
          'get_monitoring_coverage',
          'get_service_insights',
          'get_onboarding_status',
          'get_homora_version',
        ].map((name) => ({
          name,
          scopes: ['services:read'],
        })),
        { name: 'list_probes', scopes: ['probes:read'] },
        { name: 'list_heartbeats', scopes: ['probes:read'] },
        { name: 'propose_probe', scopes: ['probes:propose'] },
        { name: 'propose_acknowledgement', scopes: ['incidents:propose'] },
        {
          name: 'propose_incident_update',
          scopes: ['incidents:propose'],
        },
        {
          name: 'propose_incident_report',
          scopes: ['incidents:report'],
        },
        ...[
          'list_incidents',
          'get_incident',
          'get_operational_summary',
          'list_acknowledgements',
          'list_alert_decisions',
        ].map((name) => ({ name, scopes: ['incidents:read'] })),
        { name: 'investigate_incident', scopes: ['incidents:read', 'services:read'] },
        { name: 'list_notification_channels', scopes: ['notifications:read'] },
        ...['list_agents', 'get_agent'].map((name) => ({ name, scopes: ['agents:read'] })),
        { name: 'list_audit_history', scopes: ['audit:read'] },
        { name: 'list_status_history', scopes: ['services:read'] },
        { name: 'list_service_dependencies', scopes: ['services:read'] },
        ...[
          'propose_agent_create',
          'propose_agent_update_scopes',
          'propose_agent_revoke',
          'propose_agent_rotate',
        ].map((name) => ({ name, scopes: ['agents:propose'] })),
        ...integrationTools().map(({ name, scopes: required }) => ({
          name,
          scopes: [...required],
        })),
        ...['propose_service_card', 'propose_card_order'].map((name) => ({
          name,
          scopes: ['proposals:create'],
        })),
        { name: 'propose_group_change', scopes: ['groups:propose'] },
        ...CONFIGURATION_TOOLS.map(({ name, scope }) => ({ name, scopes: [scope] })),
        { name: 'propose_page_change', scopes: ['organization:propose'] },
        { name: 'propose_service_tags', scopes: ['organization:propose'] },
        { name: 'propose_resource_link', scopes: ['organization:propose'] },
        { name: 'propose_pin', scopes: ['organization:propose'] },
        { name: 'propose_public_visibility', scopes: ['public-status:propose'] },
        ...['list_maintenance', 'propose_maintenance'].map((name) => ({
          name,
          scopes: ['maintenance:propose'],
        })),
        { name: 'list_widgets', scopes: ['widgets:read'] },
        { name: 'list_page_widgets', scopes: ['widgets:read'] },
        { name: 'propose_widget_change', scopes: ['widgets:propose'] },
        { name: 'get_widget_data', scopes: ['widgets:read'] },
        { name: 'list_integrations', scopes: ['integrations:read'] },
        { name: 'list_integration_catalog', scopes: ['integrations:read'] },
        ...['get_integration_status', 'test_connection'].map((name) => ({
          name,
          scopes: ['integrations:read'],
          enabled: Boolean(options.connections),
        })),
        { name: 'propose_connection_setup', scopes: ['connections:propose'] },
        { name: 'propose_connection_delete', scopes: ['connections:propose'] },
        ...['search_knowledge', 'get_knowledge_resolution', 'get_runbook', 'list_runbook_runs'].map(
          (name) => ({ name, scopes: ['knowledge:read'] }),
        ),
        ...['get_similar_incidents', 'get_knowledge_insights'].map((name) => ({
          name,
          scopes: ['knowledge:read', 'incidents:read'],
        })),
        { name: 'propose_runbook', scopes: ['knowledge:propose'] },
        ...['list_inventory', 'get_inventory_item', 'list_inventory_categories'].map((name) => ({
          name,
          scopes: ['inventory:read'],
        })),
        { name: 'propose_inventory_change', scopes: ['inventory:propose'] },
        { name: 'list_host_suggestions', scopes: ['hosts:read'] },
        ...['list_capacity', 'get_capacity_history'].map((name) => ({
          name,
          scopes: ['hosts:read'],
        })),
        { name: 'list_capacity_incidents', scopes: ['hosts:read', 'incidents:read'] },
        { name: 'propose_host_link', scopes: ['hosts:propose'] },
        ...['list_docker_push_sources', 'list_docker_push_suggestions'].map((name) => ({
          name,
          scopes: ['discovery:read'],
        })),
        { name: 'propose_docker_push_card', scopes: ['discovery:read', 'proposals:create'] },
        { name: 'propose_discovered_cards', scopes: ['discovery:read', 'proposals:create'] },
        {
          name: 'list_discovery_suggestions',
          scopes: ['discovery:read'],
          enabled: Boolean(options.docker),
        },
        {
          name: 'propose_discovered_card',
          scopes: ['discovery:read', 'proposals:create'],
          enabled: Boolean(options.docker),
        },
      ];
      return result({
        scopes,
        discoveryEnabled: Boolean(options.docker) || remoteSources > 0,
        discovery: {
          enabled: Boolean(options.docker) || remoteSources > 0,
          sources: remoteSources + Number(Boolean(options.docker)),
        },
        // Read-only: agents cannot change what is public; that is an administrator decision.
        publicStatusEnabled: publicStatusEnabled(),
        tools: [
          ...definitions.map(({ name, scopes: required, enabled }) => ({
            name,
            requiredScopes: required,
            available: enabled !== false && required.every((scope) => granted.has(scope)),
          })),
          ...['list_proposals', 'get_proposal', 'withdraw_proposal'].map((name) => ({
            name,
            requiredScopes: ['any proposal scope'],
            available: Boolean(proposalAuthor()),
          })),
          {
            name: 'propose_batch',
            requiredScopes: ['scope for each item'],
            available: Boolean(proposalAuthor()),
          },
          {
            name: 'propose_revert',
            requiredScopes: ['scope of the reverted change'],
            available: Boolean(proposalAuthor()),
          },
        ],
      });
    },
  );
}
