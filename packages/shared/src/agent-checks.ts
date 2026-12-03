import type { Availability } from '@homora/device-contract';
import type { CheckType } from './services.js';

/**
 * Checks a remote agent runs from its own network and reports to Homora (ADR 0045). The agent
 * defines them; Homora never sends targets. Only the key, name, type and interval of each check
 * and its results leave the agent's host: never its address, match text or a response body.
 */
export const AGENT_CHECKS_VERSION = 1;
/** Checks per agent, both in its file and in what Homora accepts from it. */
export const AGENT_CHECKS_MAX = 100;
/** Largest body Homora accepts on `POST /docker-push/checks`. */
export const AGENT_CHECKS_BODY_MAX = 128 * 1024;
/** Longest latency an agent may report, in milliseconds. */
export const AGENT_LATENCY_MAX_MS = 60_000;
/** How far ahead of Homora's clock a result's time may be. */
export const AGENT_CLOCK_SKEW_MS = 60_000;

/** A stable identity chosen by the agent's operator, such as `nas-web`. */
export const isAgentCheckKey = (value: unknown): value is string =>
  typeof value === 'string' && /^[a-z0-9][a-z0-9-]{0,62}$/u.test(value);

/**
 * What a check found, in the monitor's own vocabulary. The state follows from the reason, so an
 * agent cannot report a state that contradicts it.
 */
export const AGENT_CHECK_REASONS = {
  responding: 'available',
  redirect: 'available',
  'login-required': 'available',
  reachable: 'available',
  'cert-expiring': 'available',
  'unexpected-status': 'unavailable',
  'not-found': 'unavailable',
  'error-status': 'unavailable',
  'no-response': 'unavailable',
  'content-mismatch': 'unavailable',
  'cert-expired': 'unavailable',
  'cert-invalid': 'unavailable',
  'destination-blocked': 'unknown',
  unchecked: 'unknown',
} as const satisfies Record<string, Availability>;
export type AgentCheckReason = keyof typeof AGENT_CHECK_REASONS;
export const isAgentCheckReason = (value: unknown): value is AgentCheckReason =>
  typeof value === 'string' && Object.hasOwn(AGENT_CHECK_REASONS, value);

/** One entry of the catalogue an agent reports: what it runs, without where. */
export type AgentCheckDescriptor = {
  key: string;
  name: string;
  type: CheckType;
  /** Seconds between checks. */
  interval: number;
};

export type AgentCheckResult = {
  key: string;
  /** When the agent ran the check, on its own clock (epoch milliseconds); only orders results. */
  at: number;
  reason: AgentCheckReason;
  latencyMs: number | null;
  httpStatus?: number;
  certExpiresAt?: number;
};

export type AgentChecksReport = {
  version: typeof AGENT_CHECKS_VERSION;
  checks: AgentCheckDescriptor[];
  /** The newest result per key not yet accepted by Homora; at most one per key. */
  results: AgentCheckResult[];
};
