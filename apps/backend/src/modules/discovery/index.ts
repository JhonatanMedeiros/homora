/** Backend Docker discovery capability. Local source access and remote push remain separate. */
export {
  createDockerSource,
  parseDockerHost,
  type DockerContainer,
  type DockerHost,
  type DockerSource,
} from './local.js';
export {
  parseDocker,
  type DiscoveryEntry,
  type DiscoveryOverride,
  type DiscoveryRejected,
  type DiscoverySkipped,
} from './labels.js';
export {
  fingerprintReview,
  importResults,
  overridesSchema,
  toOverrides,
  type ImportResult,
} from './review.js';
export { createDockerPush, pushInventorySchema, PUSH_FRESHNESS_MS } from './push.js';
export { createDockerState, LOCAL_STATE_CACHE_MS } from './state.js';
export { agentChecksReportSchema } from './agent-check-report.js';
export { createAgentChecks } from './agent-checks.js';
export { registerDiscoveryRoutes } from './discovery.routes.js';
export { registerDockerPushRoutes } from './docker-push.routes.js';
export { registerMcpDiscoveryTools } from './discovery.mcp.js';
export { discoverySchema } from './discovery-schema.js';
export { registerDiscoveryModule } from './discovery.module.js';
