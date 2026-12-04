import type { Availability, ServiceInput, ServiceStatus, StatusReason } from '@homora/shared';
import { hostOf, isPrivateHost } from '@homora/utils';
import { formatDateTime } from '@/i18n';

export type { Availability, ServiceStatus, StatusReason };
export { hostOf, isPrivateHost };

/** Addresses of the server itself, which monitoring never reaches even with permission. */
export function isLoopback(url: string): boolean {
  return /^(localhost|127(\.\d+){3}|\[::1\])$/.test(hostOf(url).replace(/:\d+$/, ''));
}

export const emptyService: ServiceInput = {
  name: '',
  url: '',
  category: '',
  description: '',
  allowPrivate: false,
  checkType: 'http',
  checkInterval: null,
};

export type { ServiceGroup } from '@homora/contracts';
/** What the status light shows: an online service that is slower than its limit reads `degraded`. */
export type LightState = Availability | 'degraded' | 'maintenance';

export const formatAttempt = formatDateTime;

export const byPosition = <T extends { position?: number }>(a: T, b: T) =>
  (a.position ?? 0) - (b.position ?? 0);
