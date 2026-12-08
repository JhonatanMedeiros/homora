import type { createAuth } from '../auth/index.js';
import type { createServiceMonitor } from '../monitoring/index.js';
import type { createServiceConfiguration } from '../services/index.js';
import type { createAgentChecks } from './agent-checks.js';
import type { createDockerPush } from './push.js';
import type { createDockerState } from './state.js';

/** What the discovery routes are given by the application. */
export type DiscoveryRouteDependencies = {
  push: ReturnType<typeof createDockerPush>;
  configuration: ReturnType<typeof createServiceConfiguration>;
  monitor: ReturnType<typeof createServiceMonitor>;
  auth: ReturnType<typeof createAuth>;
  state: ReturnType<typeof createDockerState>;
  agentChecks: ReturnType<typeof createAgentChecks>;
  agentCapacity: (token: string, body: unknown) => 'ok' | 'unauthorized' | 'invalid' | 'disabled';
};
