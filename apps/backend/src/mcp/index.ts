import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { DatabaseSync } from 'node:sqlite';
import { createProposalService } from '../proposals/index.js';
import { createServiceConfiguration } from '../services/index.js';
import { registerMcpOperationalTools } from './operational-tools.js';
import { registerMcpServiceTools } from './service-tools.js';
import { registerMcpProposalTools } from './proposal-tools.js';
import { registerMcpCapabilitiesTool } from './capabilities-tools.js';
import { registerMcpIntegrationTools } from './integration-tools.js';
import { registerMcpHostTools } from './host-tools.js';
import { registerMcpDiscoveryTools } from './discovery-tools.js';
import { registerIntegrationTools } from './integration-extensions.js';
import type { McpOptions, McpRuntimeContext } from './tool-context.js';
import { defineMcpTools, registerMcpModules } from '../core/mcp-registry.js';
import { createDockerPush } from '../discovery/index.js';
import { createMcpIdentity } from './identity.js';
import { failed, publicUrl, result, unauthorized } from './responses.js';

export function createMcp(database: DatabaseSync, options: McpOptions = {}) {
  const configuration = createServiceConfiguration(database);
  /** Groups with the name of the page they are on, so agents can name it. */
  const groupsWithPage = () => {
    const names = new Map(configuration.listPages().map((page) => [page.id, page.name]));
    return configuration.listGroups().map(({ pageId, ...group }) => ({
      ...group,
      page: pageId === null ? null : (names.get(pageId) ?? null),
    }));
  };
  const dockerPush = createDockerPush(database);
  const proposalService = createProposalService(database, configuration);
  const server = new McpServer({ name: 'homora', version: '0.1.0' });
  const publicStatusEnabled = () => {
    try {
      const row = database
        .prepare("SELECT value FROM app_settings WHERE key='public_status_enabled'")
        .get() as { value: string } | undefined;
      return row?.value === 'true';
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
    defineMcpTools('monitoring', registerMcpOperationalTools),
    defineMcpTools('proposals', registerMcpProposalTools),
    defineMcpTools('integrations', registerMcpIntegrationTools),
    defineMcpTools('hosts', registerMcpHostTools),
    defineMcpTools('discovery', registerMcpDiscoveryTools),
    defineMcpTools('integration-extensions', registerIntegrationTools),
  ]);
  return server;
}
