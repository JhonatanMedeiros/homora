import type { DeviceCapacityItem } from '@homora/device-contract';
import type { MessageKey } from '../../i18n/messages.ts';

/** A cached answer is never presented as a current capacity state. */
export function capacityState(item: DeviceCapacityItem, cached: boolean): MessageKey {
  if (cached || item.freshness === 'stale') return 'capacityStale';
  if (item.freshness === 'unavailable') return 'capacityUnavailable';
  if (item.severity === 'critical') return 'capacityCritical';
  if (item.severity === 'attention') return 'capacityAttention';
  if (item.severity === 'normal') return 'capacityNormal';
  return 'capacityNoRule';
}

/** Cached server answers cannot keep a metric current indefinitely between refreshes. */
export function capacityAnswerStale(generatedAt: string, now: number, failed: boolean): boolean {
  const at = Date.parse(generatedAt);
  return failed || !Number.isFinite(at) || at > now || now - at >= 60_000;
}
