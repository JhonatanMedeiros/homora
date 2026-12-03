import type { CheckType } from '@homora/shared';

export type PushSource = {
  id: string;
  name: string;
  revoked: number;
  receivedAt: number | null;
  stale: boolean;
  /** Set when container state is turned on for this source. */
  state?: { receivedAt: number | null };
  /** When the agent last reported its checks (ADR 0045); absent from older servers. */
  checksReceivedAt?: number | null;
  /** Monitors this agent feeds, deleted with the source. */
  agentMonitors?: number;
  /** The agent feeds monitors but stopped reporting its checks. */
  checksSilent?: boolean;
};

/** One check an agent reports: what it runs, never where. */
export type AgentCheck = {
  key: string;
  name: string;
  type: CheckType;
  interval: number;
  reported: boolean;
  monitorId: number | null;
  lastResult: {
    status: 'available' | 'unavailable' | 'unknown';
    reason: string;
    latencyMs: number | null;
    httpStatus: number | null;
    receivedAt: number;
    stale: boolean;
  } | null;
};

export type SourceChange = 'revoke' | 'remove' | 'rotate';
