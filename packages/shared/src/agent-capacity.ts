/** Versioned, opt-in capacity readings; filesystem paths stay on the agent. */
export const AGENT_CAPACITY_VERSION = 1;
export const AGENT_CAPACITY_MAX_READINGS = 18;
export const AGENT_CAPACITY_BODY_MAX = 16 * 1024;
export type AgentCapacityReading = {
  key: string;
  metric: 'cpu' | 'memory' | 'disk';
  used: number;
  total: number;
};
export type AgentCapacityReport = {
  version: typeof AGENT_CAPACITY_VERSION;
  observedAt: number;
  intervalMs: number;
  readings: AgentCapacityReading[];
};
