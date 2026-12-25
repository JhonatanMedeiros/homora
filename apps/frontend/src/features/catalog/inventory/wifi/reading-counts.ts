/** What a reading lets a screen say: the Wi-Fi tab and the overview go by the same rule. */
import type { NetworkReading } from '@homora/contracts';
import { t } from '@/i18n';

/** Gaps after which a count is a floor rather than a total. */
const PARTIAL = [
  'truncated',
  'page-failed',
  'list-changed',
  'unreadable-items',
  'presence-unknown',
] as const;
/** Gaps after which an empty list says nothing at all. */
const UNCOUNTED = ['collection-disabled', 'collection-unknown'] as const;

const has = (reading: NetworkReading, gaps: readonly NetworkReading['gaps'][number][]) =>
  reading.gaps.some((gap) => gaps.includes(gap));

export const countsOf = (reading: NetworkReading) => ({
  counted: !has(reading, UNCOUNTED),
  atLeast: has(reading, PARTIAL),
});

/** Why a reading lists no access point. */
export function noAccessPointText(reading: NetworkReading) {
  if (reading.wireless === null) return t('netwifi.noWifiData');
  return t(
    has(reading, ['access-points-unavailable'])
      ? 'netwifi.accessPointsUnread'
      : 'netwifi.noAccessPoints',
  );
}
