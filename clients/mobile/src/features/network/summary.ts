import type { DeviceNetworkKind, DeviceNetworkLink } from '@homora/device-contract';
import type { MessageKey } from '../../i18n/messages.ts';
import type { Tone } from '../../ui/status-color.ts';

/** How one kind of connectivity reference reads on screen. Pure. */

export const NETWORK_KIND_LABELS: Record<DeviceNetworkKind, MessageKey> = {
  external: 'networkExternal',
  local: 'networkLocal',
};

const STATES: Record<DeviceNetworkLink['state'], { tone: Tone; word: MessageKey }> = {
  ok: { tone: 'up', word: 'networkOk' },
  attention: { tone: 'slow', word: 'networkAttention' },
  down: { tone: 'down', word: 'networkDown' },
  maintenance: { tone: 'maintenance', word: 'networkMaintenance' },
  unknown: { tone: 'unknown', word: 'networkUnknown' },
};

/**
 * An answer that is no longer current says nothing about now, whatever it said then; a check the
 * server itself holds as old is told apart from one that never ran.
 */
export function networkState(link: DeviceNetworkLink, cached: boolean) {
  if (cached) return { tone: 'unknown', word: 'networkOld' } as const;
  if (link.state === 'unknown' && link.stale)
    return { tone: 'unknown', word: 'networkOldCheck' } as const;
  return STATES[link.state];
}

/** What is written under the state. A count reads as now, so a saved answer keeps only what is dated. */
export function networkFacts(link: DeviceNetworkLink, cached: boolean) {
  return {
    count: cached ? null : { answering: link.answering, total: link.total },
    checkedAt: link.checkedAt,
    downSince: cached ? null : link.downSince,
  };
}
