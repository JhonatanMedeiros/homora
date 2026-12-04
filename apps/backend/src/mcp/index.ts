import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { DatabaseSync } from 'node:sqlite';
import { createProposalService } from '../proposals/index.js';
import { createServiceConfiguration } from '../services/index.js';
import { registerMcpOperationalTools } from './operational-tools.js';
import { registerMcpServiceTools } from './service-tools.js';
import { registerMcpServiceSearchTools } from './service-search.js';
import { registerMcpProposalTools } from './proposal-tools.js';
import { registerMcpCapabilitiesTool } from './capabilities-tools.js';
import { registerMcpIntegrationTools } from './integration-tools.js';
import { registerMcpHostTools } from './host-tools.js';
import { registerMcpDiscoveryTools } from './discovery-tools.js';
import { registerIntegrationTools } from './integration-extensions.js';
import { registerMcpMonitoringReadTools } from './monitoring-read-tools.js';
import { registerMcpIntegrationReadTools } from './integration-read-tools.js';
import { registerMcpConfigurationProposalTools } from './configuration-proposal-tools.js';
import type { McpOptions } from './tool-context.js';
import { createDockerPush } from '../discovery/index.js';
import { createMcpIdentity } from './identity.js';
import { failed, publicUrl, result, unauthorized } from './responses.js';
import { reviewUrlOf, withProposalOptions } from './proposal-tool-options.js';
import { registerMcpResources } from './resources.js';
import { registerMcpPrompts } from './prompts.js';
import { registerMcpIncidentReportTool } from './incident-report-tool.js';
import { registerMcpRevertTool } from './revert-tool.js';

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
  withProposalOptions(server, { dryRun: proposalService.dryRun, reviewUrl: reviewUrlOf() });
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
  registerMcpCapabilitiesTool(server, {
    authorize,
    unauthorized,
    result,
    proposalAuthor,
    options,
    dockerPush,
    publicStatusEnabled,
  });
  registerMcpServiceTools(server, {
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
  });
  registerMcpServiceSearchTools(server, {
    database,
    configuration,
    authorize,
    unauthorized,
    failed,
    result,
    publicUrl,
  });
  registerMcpOperationalTools(server, {
    database,
    authorize,
    unauthorized,
    failed,
    result,
    publicUrl,
  });
  registerMcpProposalTools(server, {
    database,
    proposalService,
    token,
    authorize,
    unauthorized,
    failed,
    result,
    proposalAuthor,
  });
  registerMcpIntegrationTools(server, {
    database,
    options,
    authorize,
    unauthorized,
    failed,
    result,
    proposalService,
  });
  registerMcpHostTools(server, {
    database,
    options,
    configuration,
    authorize,
    unauthorized,
    failed,
    result,
    proposalService,
  });
  registerMcpDiscoveryTools(server, {
    options,
    dockerPush,
    authorize,
    unauthorized,
    failed,
    result,
    publicUrl,
    proposalService,
  });
  registerMcpMonitoringReadTools(server, { database, authorize, unauthorized, failed, result });
  registerMcpIntegrationReadTools(server, {
    database,
    options,
    authorize,
    unauthorized,
    failed,
    result,
  });
  registerMcpConfigurationProposalTools(server, {
    proposalService,
    authorize,
    unauthorized,
    failed,
    result,
  });
  registerIntegrationTools(server, { options, authorize, result, failed });
  registerMcpIncidentReportTool(server, {
    proposalService,
    authorize,
    unauthorized,
    failed,
    result,
  });
  registerMcpRevertTool(server, { proposalService, authorize, unauthorized, failed, result });
  registerMcpResources(server, { database, configuration, authorize, publicUrl });
  registerMcpPrompts(server);
  return server;
}
