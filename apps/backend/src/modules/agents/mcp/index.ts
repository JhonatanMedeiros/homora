import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { DatabaseSync } from 'node:sqlite';
import { createProposalService } from '../proposals/index.js';
import {
  createServiceConfiguration,
  registerMcpServiceSearchTools,
  registerMcpServiceTools,
} from '../../services/index.js';
import {
  registerMcpMonitoringReadTools,
  registerMcpOperationalTools,
} from '../../monitoring/index.js';
import { registerMcpCapacityTools } from '../../capacity/index.js';
import { registerMcpProposalTools } from './proposal-tools/index.js';
import { registerMcpCapabilitiesTool } from './capabilities.mcp.js';
import {
  registerMcpIntegrationTools,
  registerMcpHostTools,
  registerIntegrationTools,
  registerMcpIntegrationReadTools,
} from '../../integrations/index.js';
import { registerMcpDiscoveryTools, createDockerPush } from '../../discovery/index.js';
import type { McpOptions, McpRuntimeContext } from './tool-context.js';
import {
  defineMcpTools,
  listTokenScopedTools,
  registerMcpModules,
} from '../../../core/mcp-registry.js';
import { createMcpIdentity } from './identity.js';
import { readSetting } from '../../../core/app-settings.js';
import { failed, publicUrl, result, unauthorized } from './responses.js';
import { registerMcpConfigurationProposalTools } from './proposal-tools/index.js';
import { registerMcpIncidentReportTool } from './proposal-tools/index.js';
import { registerMcpRevertTool } from './proposal-tools/index.js';
import { reviewUrlOf, withProposalOptions } from './proposal-tools/index.js';
import { registerMcpResources } from './resources.js';
import { registerMcpPrompts } from './prompts.js';
import { registerMcpAlertTools } from '../../notifications/index.js';
import { registerMcpKnowledgeTools } from '../../knowledge/index.js';
import { registerMcpInventoryTools } from '../../inventory/index.js';
import { COMPACT_TOOL_NAMES, registerMcpCompactTools } from './compact-tools.mcp.js';

export function createMcp(database: DatabaseSync, options: McpOptions = {}) {
  const configuration = createServiceConfiguration(database);
  /** Groups with the name of the page they are on, so agents can name it. */
  const groupsWithPage = () => {
    const names = new Map(configuration.listPages().map((page) => [page.id, page.name]));
    return configuration
      .listGroups()
      .map(({ pageId, ...group }) =>
        Object.assign(group, { page: pageId === null ? null : (names.get(pageId) ?? null) }),
      );
  };
  const dockerPush = createDockerPush(database);
  const proposalService = createProposalService(database, configuration);
  const server = new McpServer({ name: 'homora', version: '0.1.0' });
  withProposalOptions(server, { dryRun: proposalService.dryRun, reviewUrl: reviewUrlOf() });
  const publicStatusEnabled = () => {
    try {
      return readSetting(database, 'public_status_enabled') === 'true';
    } catch {
      // A settings table that cannot be read means the public status page is treated as disabled.
      return false;
    }
  };
  const { token, authorize, proposalAuthor } = createMcpIdentity(
    proposalService,
    () => options.token ?? process.env.HOMORA_AGENT_TOKEN,
  );
  const context = {
    database,
    configuration,
    proposalService,
    token,
    authorize,
    unauthorized,
    failed,
    result,
    publicUrl,
    groupsWithPage,
    proposalAuthor,
    options,
    dockerPush,
    publicStatusEnabled,
  } satisfies McpRuntimeContext;
  // The order is the order agents see the tools in.
  registerMcpModules(server, context, [
    defineMcpTools('capabilities', registerMcpCapabilitiesTool),
    defineMcpTools('services', registerMcpServiceTools),
    defineMcpTools('service-search', registerMcpServiceSearchTools),
    defineMcpTools('monitoring', registerMcpOperationalTools),
    defineMcpTools('proposals', registerMcpProposalTools),
    defineMcpTools('integrations', registerMcpIntegrationTools),
    defineMcpTools('hosts', registerMcpHostTools),
    defineMcpTools('discovery', registerMcpDiscoveryTools),
    defineMcpTools('monitoring-read', registerMcpMonitoringReadTools),
    defineMcpTools('capacity', registerMcpCapacityTools),
    defineMcpTools('alerts-read', registerMcpAlertTools),
    defineMcpTools('integration-read', registerMcpIntegrationReadTools),
    defineMcpTools('configuration-proposals', registerMcpConfigurationProposalTools),
    defineMcpTools('integration-extensions', registerIntegrationTools),
    defineMcpTools('incident-report', registerMcpIncidentReportTool),
    defineMcpTools('revert', registerMcpRevertTool),
    defineMcpTools('knowledge', registerMcpKnowledgeTools),
    defineMcpTools('inventory', registerMcpInventoryTools),
  ]);
  const compact = options.toolSurface === 'compact';
  if (compact) registerMcpCompactTools(server, context);
  // Listed after every module registered its tools: a token sees only the tools its scopes allow,
  // and a compact surface lists only the two tools that reach the rest.
  listTokenScopedTools(
    server,
    (scope) => Boolean(authorize(scope)),
    compact ? (name) => COMPACT_TOOL_NAMES.has(name) : undefined,
  );
  registerMcpResources(server, context);
  registerMcpPrompts(server);
  return server;
}

export { registerMcpHttp } from './http.js';
export { parseMcpToolSurface, type McpToolSurface } from './tool-surface.js';
export type { McpToolContext, McpRuntimeContext } from './tool-context.js';
