/** One source: its consent, how good its last reading is, and its access points. */
import { Link } from 'react-router';
import type { NetworkReading, WifiSource } from '@homora/contracts';
import { Button } from '@homora/ui/button';
import { t } from '@/i18n';
import { CollectionStatus, Consent } from '../devices/index';
import { Section } from '../section';
import { AccessPointCard } from './access-point';
import { countsOf, noAccessPointText } from './reading-counts';

/** A source that cannot see wired devices says so instead of counting none. */
function Totals({ reading, atLeast }: { reading: NetworkReading; atLeast: boolean }) {
  const { connected, wired, wireless } = reading;
  if (wireless === null) return null;
  if (connected === null || wired === null)
    return (
      <p className="text-sm">
        {t(atLeast ? 'netwifi.wifiOnlyAtLeast' : 'netwifi.wifiOnly', { wireless })}
      </p>
    );
  const key = atLeast ? 'netwifi.totalsAtLeast' : 'netwifi.totals';
  // Chosen here: the Portuguese plural rules would also make zero singular.
  return (
    <p className="text-sm">
      {t(connected === 1 ? `${key}_one` : key, { connected, wireless, wired })}
    </p>
  );
}

function Reading({ source, reading }: { source: WifiSource; reading: NetworkReading }) {
  const { counted, atLeast } = countsOf(reading);
  // Nothing was read about Wi-Fi: no count and no claim that there is no access point.
  if (reading.wireless === null)
    return <p className="text-sm text-muted-foreground">{t('netwifi.noWifiData')}</p>;
  return (
    <>
      {counted ? <Totals reading={reading} atLeast={atLeast} /> : null}
      {reading.accessPoints.length === 0 ? (
        <p className="text-sm text-muted-foreground">{noAccessPointText(reading)}</p>
      ) : (
        <ul
          aria-label={t('netwifi.accessPoints', { name: source.name })}
          className="grid gap-3 lg:grid-cols-2"
        >
          {reading.accessPoints.map((point) => (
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
    </>
  );
}

export function WifiSourceCard({ source }: { source: WifiSource }) {
  const reading = source.collection?.reading;
  return (
    <Section
      title={source.name}
      actions={
        <>
          <Consent source={source} />
          <Button asChild variant="ghost" className="pointer-coarse:h-11">
            <Link to="/network/devices">{t('netwifi.manage')}</Link>
          </Button>
        </>
      }
    >
      {source.individual ? (
        <>
          <CollectionStatus collection={source.collection} />
          {reading ? <Reading source={source} reading={reading} /> : null}
        </>
      ) : (
        <p className="text-sm text-muted-foreground">{t('netwifi.off')}</p>
      )}
    </Section>
  );
}
