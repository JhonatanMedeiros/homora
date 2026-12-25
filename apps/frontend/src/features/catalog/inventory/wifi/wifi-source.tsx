/** One source that was allowed to report clients: how good its reading is and what it says. */
import { useId, type ReactNode } from 'react';
import type { NetworkReading, WifiSource } from '@homora/contracts';
import { t } from '@/i18n';
import { CollectionStatus } from '../devices/index';
import { AccessPointCard } from './access-point';
import { countsOf, signalThresholds } from './reading-counts';
import { WifiFigures } from './wifi-figures';

const connectedFirst = (points: NetworkReading['accessPoints']) => [
  ...points.filter((point) => point.state === 'connected'),
  ...points.filter((point) => point.state !== 'connected'),
];

function Reading({
  source,
  reading,
  extra,
}: {
  source: WifiSource;
  reading: NetworkReading;
  extra?: ReactNode;
}) {
  const { counted, atLeast } = countsOf(reading);
  // Nothing was read about Wi-Fi: no count and no claim that there is no access point.
  if (reading.wireless === null)
    return <p className="text-sm text-muted-foreground">{t('netwifi.noWifiData')}</p>;
  return (
    <>
      <WifiFigures reading={reading} clients={source.clients} extra={extra} />
      {/* With none listed, the access point figure above already says why. */}
      {reading.accessPoints.length === 0 ? null : (
        <ul
          aria-label={t('netwifi.accessPoints', { name: source.name })}
          className="m-0 grid list-none items-start gap-3 p-0 md:grid-cols-2 lg:grid-cols-3"
        >
          {connectedFirst(reading.accessPoints).map((point) => (
            <AccessPointCard
              key={point.id}
              point={point}
              counted={counted}
              atLeast={atLeast}
              clients={source.clients.filter((client) => client.accessPointId === point.id)}
            />
          ))}
        </ul>
      )}
      {reading.unattributed > 0 ? (
        <p className="text-sm text-muted-foreground">
          {t('netwifi.unattributed', {
            count: atLeast
              ? t('netwifi.atLeast', { count: reading.unattributed })
              : reading.unattributed,
          })}
        </p>
      ) : null}
      <p className="m-0 text-xs text-muted-foreground">{signalThresholds()}</p>
    </>
  );
}

export function WifiSourceSection({ source, extra }: { source: WifiSource; extra?: ReactNode }) {
  const id = useId();
  const reading = source.collection?.reading;
  return (
    <section aria-labelledby={id} className="flex min-w-0 flex-col gap-3">
      <h2 id={id} className="m-0 text-base font-semibold break-words">
        {source.name}
      </h2>
      <CollectionStatus collection={source.collection} />
      {reading ? <Reading source={source} reading={reading} extra={extra} /> : null}
    </section>
  );
}
