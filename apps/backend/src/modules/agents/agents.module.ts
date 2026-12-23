import type { FastifyInstance } from 'fastify';
import type { AuditLog } from '../../core/audit.js';
import { registerAgentAutoApprovalRoutes } from './agent-auto-approval.routes.js';
import { registerAgentProposalRoutes } from './agent-proposals.routes.js';
import { registerMcpHttp } from './mcp/index.js';
import { registerRestRoutes } from './rest/index.js';
import { registerPhoneReviewRoutes } from './agent-phone.routes.js';

type McpHttp = Parameters<typeof registerMcpHttp>;

export type AgentsModuleDependencies = {
  sqlite: McpHttp[1];
  proposals: McpHttp[2];
  vault: McpHttp[3];
  connections: McpHttp[4];
  dockerSource: McpHttp[5];
  allowedOrigins: McpHttp[6];
  apiPort: number;
  measurement: Parameters<typeof registerRestRoutes>[3];
  serviceMonitor: Parameters<typeof registerAgentProposalRoutes>[2];
  auth: Parameters<typeof registerAgentProposalRoutes>[3];
  audit: AuditLog;
};

/** What agents reach: the REST API, MCP over HTTP, and the review of their proposals. */
export function registerAgentsModule(app: FastifyInstance, deps: AgentsModuleDependencies) {
  const { sqlite, proposals, audit } = deps;
  registerRestRoutes(app, sqlite, proposals, deps.measurement, audit);
  registerMcpHttp(
    app,
    sqlite,
    proposals,
    deps.vault,
    deps.connections,
    deps.dockerSource,
    deps.allowedOrigins,
    deps.apiPort,
  );
  registerAgentProposalRoutes(app, proposals, deps.serviceMonitor, deps.auth, audit);
  registerAgentAutoApprovalRoutes(app, proposals, deps.auth);
  registerPhoneReviewRoutes(app, sqlite, proposals, deps.serviceMonitor, audit);
}
