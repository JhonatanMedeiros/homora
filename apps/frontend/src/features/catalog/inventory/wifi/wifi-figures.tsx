/** A source's totals: clients, access points and weak signals, each only as far as it was read. */
import type { ReactNode } from 'react';
import type { NetworkReading, WifiClient } from '@homora/contracts';
import { WEAK_SIGNAL_DBM } from '@homora/shared';
import { StatCard } from '@/components/stat-card';
import { t } from '@/i18n';
import { countsOf, noAccessPointText, signalBands } from './reading-counts';

const floor = (count: number, atLeast: boolean) =>
  atLeast ? t('netwifi.atLeast', { count }) : String(count);

function Clients({ reading }: { reading: NetworkReading }) {
  const { connected, wired, wireless } = reading;
  const { counted, atLeast } = countsOf(reading);
  const detail = () => {
    // A source that cannot see wired devices says so instead of counting none.
    if (connected === null || wired === null) return t('netwifi.wiredUnseen');
    if (!counted) return t('netwifi.uncounted');
    return t('netwifi.wiredTotal', {
      wired: floor(wired, atLeast),
      connected: floor(connected, atLeast),
    });
  };
  return (
    <StatCard
      label={t('netwifi.wifiClients')}
      value={counted && wireless !== null ? floor(wireless, atLeast) : '—'}
    >
      {detail()}
    </StatCard>
  );
}

function AccessPoints({ reading }: { reading: NetworkReading }) {
  const points = reading.accessPoints;
  if (points.length === 0)
    return (
      <StatCard label={t('netwifi.pointsStat')} value="—">
        {noAccessPointText(reading)}
      </StatCard>
    );
  const connected = points.filter((point) => point.state === 'connected').length;
  const disconnected = points.filter((point) => point.state === 'disconnected').length;
  const unknown = points.filter((point) => point.state === 'unknown').length;
  // A source that never says whether a radio is up has no fault to show, only a number of radios.
  if (unknown === points.length)
    return (
      <StatCard label={t('netwifi.pointsStat')} dot="unknown" value={String(points.length)}>
        {t('netwifi.stateUnreported')}
      </StatCard>
    );
  const other = points.length - connected - disconnected;
  const detail = [
    disconnected > 0
      ? t(disconnected === 1 ? 'netwifi.disconnected_one' : 'netwifi.disconnected', {
          count: disconnected,
        })
      : '',
    other > 0 ? t('netwifi.otherState', { count: other }) : '',
  ].filter(Boolean);
  return (
    <StatCard
      label={t('netwifi.pointsStat')}
      dot={disconnected > 0 ? 'destructive' : other > 0 ? 'warning' : 'success'}
      value={t('netwifi.pointsOf', { connected, total: points.length })}
    >
      {detail.length > 0 ? detail.join(' · ') : t('netwifi.allConnected')}
    </StatCard>
  );
}

function Weak({ reading, clients }: { reading: NetworkReading; clients: readonly WifiClient[] }) {
  const { counted, atLeast } = countsOf(reading);
  const bands = signalBands(clients);
  const wireless = reading.wireless ?? 0;
  // With clients and no dBm among them, a zero would read as a good signal everywhere.
  const known = counted && (bands.measured > 0 || wireless === 0);
  const detail = () => {
    if (!counted) return t('netwifi.uncounted');
    if (!known) return t('netwifi.signalUnreported');
    return [
      t('netwifi.weakDetail', { dbm: WEAK_SIGNAL_DBM }),
      bands.unmeasured > 0 ? t('netwifi.noDbm', { count: bands.unmeasured }) : '',
    ]
      .filter(Boolean)
      .join(' · ');
  };
  return (
    <StatCard
      label={t('netwifi.weakStat')}
      dot={known && bands.weak > 0 ? 'warning' : undefined}
      // Clients the reading counted and did not list may be weak too.
      value={known ? floor(bands.weak, atLeast || clients.length < wireless) : '—'}
    >
      {detail()}
    </StatCard>
  );
}

export function WifiFigures({
  reading,
  clients,
  extra,
}: {
  reading: NetworkReading;
  clients: readonly WifiClient[];
  /** A figure only some kinds of connection report. */
  extra?: ReactNode;
}) {
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <Clients reading={reading} />
      <AccessPoints reading={reading} />
      <Weak reading={reading} clients={clients} />
      {extra}
    </div>
  );
}
