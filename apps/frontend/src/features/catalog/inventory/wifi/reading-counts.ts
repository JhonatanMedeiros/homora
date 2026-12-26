/** What a reading lets a screen say: the Wi-Fi tab and the overview go by the same rule. */
import type { NetworkReading, WifiClient } from '@homora/contracts';
import { WEAK_SIGNAL_DBM } from '@homora/shared';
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

type AccessPoint = NetworkReading['accessPoints'][number];

const has = (reading: NetworkReading, gaps: readonly NetworkReading['gaps'][number][]) =>
  reading.gaps.some((gap) => gaps.includes(gap));

export const countsOf = (reading: NetworkReading) => ({
  counted: !has(reading, UNCOUNTED),
  atLeast: has(reading, PARTIAL),
});

export const wirelessTotal = ({ clients }: AccessPoint) =>
  Object.values(clients).reduce((sum, count) => sum + count, 0);

/** Off the network with nothing listed, there was nobody to ask: that is not a zero. */
export const clientsUnread = (point: AccessPoint) =>
  point.state !== 'connected' && wirelessTotal(point) === 0;

/** At this or weaker a signal is no longer good; `WEAK_SIGNAL_DBM` is where it becomes weak. */
export const FAIR_SIGNAL_DBM = -60;

/** Listed clients by signal. One that states no dBm is in none of the bands, not in the good one. */
export function signalBands(clients: readonly Pick<WifiClient, 'signalDbm'>[]) {
  const bands = { good: 0, fair: 0, weak: 0, unmeasured: 0 };
  for (const { signalDbm } of clients) {
    if (signalDbm === null) bands.unmeasured += 1;
    else if (signalDbm <= WEAK_SIGNAL_DBM) bands.weak += 1;
    else if (signalDbm <= FAIR_SIGNAL_DBM) bands.fair += 1;
    else bands.good += 1;
  }
  return { ...bands, measured: clients.length - bands.unmeasured };
}

/** The thresholds the signal figures go by, said once for the whole list. */
export const signalThresholds = () =>
  t('netwifi.thresholds', {
    good: FAIR_SIGNAL_DBM,
    fair: WEAK_SIGNAL_DBM + 1,
    weak: WEAK_SIGNAL_DBM,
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
