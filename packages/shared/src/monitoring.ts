import type { Availability } from '@homora/device-contract';

export type { Availability };

/** Health probe status reason from monitor; absent in responses from older versions. */
export const STATUS_REASONS = [
  'responding',
  'redirect',
  'login-required',
  'unexpected-status',
  'not-found',
  'error-status',
  'reachable',
  'destination-blocked',
  'no-response',
  'content-mismatch',
  'cert-expired',
  'cert-invalid',
  'cert-expiring',
  'maintenance',
  'unchecked',
  'connectivity-lost',
  'heartbeat-ok',
  'heartbeat-missed',
  'heartbeat-failed',
  'heartbeat-runtime',
] as const;
export type StatusReason = (typeof STATUS_REASONS)[number];

export type ServiceStatus = {
  status: Availability;
  lastAttempt: string | null;
  reason?: StatusReason;
  httpStatus?: number | null;
  latencyMs?: number | null;
  expectedStatus?: string | null;
  /** TLS checks: when the certificate expires (epoch milliseconds). */
  certExpiresAt?: number;
  /** The failure belongs to the monitor itself, so the service's state is not known. */
  unmeasured?: boolean;
};
