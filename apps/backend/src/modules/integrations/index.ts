export type {
  IntegrationAdapter,
  IntegrationMetadata,
  IntegrationTransport,
  IntegrationContext,
  IntegrationRegistration,
} from '@homora/integrations/backend';
export { createIntegrationRegistry } from './adapter-registry.js';
export { createObservationCache, IntegrationInvalidatedError } from './observation-cache.js';
export { registerConnectionRoutes } from './connections.routes.js';
export { integrationRegistry } from './integration-registry.js';
export { createIntegrationConnections } from './integration-connections.js';
export {
  migrateLegacyConnectionsAtStartup,
  resolveLegacyConnection,
} from './legacy-integrations.js';
export { definitionOf, integrationTypeSchema, publicFieldShape } from './integration-fields.js';
export { deleteConnectionRow } from './delete-connection.js';
export { registerMcpIntegrationTools } from './integrations.mcp.js';
export { registerMcpIntegrationReadTools } from './integration-read.mcp.js';
export { registerMcpHostTools } from './hosts.mcp.js';
export { registerIntegrationTools } from './integration-extensions.mcp.js';
export {
  connectionDeleteProposal,
  connectionSetupProposal,
  connectionSetupSchema,
  widgetChangeSchema,
  widgetProposal,
} from './integrations.proposals.js';
export { registerIntegrationsModule } from './integrations.module.js';
