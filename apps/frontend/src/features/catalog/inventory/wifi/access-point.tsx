/** An access point: clients per band, and who they were in the last reading. */
import { Link } from 'react-router';
import type { NetworkReading, WifiClient } from '@homora/contracts';
import { Badge } from '@homora/ui/badge';
import { Disclosure } from '@homora/ui/disclosure';
import { DEVICE_BANDS } from '@homora/shared';
import { t } from '@/i18n';
import { bandName, devicePath, signalText } from '../devices/index';

type AccessPoint = NetworkReading['accessPoints'][number];

function Client({ client }: { client: WifiClient }) {
  const name = client.hostname ?? client.address ?? client.mac ?? t('netdev.unnamed');
  return (
    <li className="py-2">
      <p className="font-medium break-words">
        {client.device ? (
          <Link to={devicePath(client.device.uid)} className="underline underline-offset-4">
            {client.device.name}
          </Link>
        ) : (
          name
        )}
      </p>
      <p className="text-sm break-words text-muted-foreground">
        {[
          client.device && client.hostname ? client.hostname : '',
          client.band ? bandName(client.band) : t('netwifi.unknownBand'),
          signalText(client),
          client.address ?? '',
          client.mac ?? '',
        ]
          .filter(Boolean)
          .join(' · ')}
      </p>
    </li>
  );
}

type Props = {
  point: AccessPoint;
  clients: readonly WifiClient[];
  /** False when the source gave nothing to count: a dash, never a zero. */
  counted: boolean;
  atLeast: boolean;
};

export function AccessPointCard({ point, clients, counted, atLeast }: Props) {
  const total = Object.values(point.clients).reduce((sum, count) => sum + count, 0);
  const show = (count: number) => {
    if (!counted) return '—';
    return atLeast ? t('netwifi.atLeast', { count }) : String(count);
  };
  const figures = [
    [t('netwifi.wifiClients'), total],
    ...DEVICE_BANDS.map((band) => [bandName(band), point.clients[band]] as const),
    ...(point.clients.unknown > 0
      ? [[t('netwifi.unknownBand'), point.clients.unknown] as const]
      : []),
  ] as const;
  return (
    <li className="flex min-w-0 flex-col gap-3 rounded-lg border p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="min-w-0 font-medium break-words">{point.name}</h3>
        <Badge variant={point.state === 'connected' ? 'secondary' : 'outline'}>
          {t(`netwifi.state.${point.state}`)}
        </Badge>
      </div>
      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {figures.map(([label, count]) => (
          <div key={label} className="min-w-0">
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="font-mono text-lg break-words tabular-nums">{show(count)}</dd>
          </div>
        ))}
      </dl>
      {clients.length > 0 ? (
        <Disclosure label={t('netwifi.show', { name: point.name, count: clients.length })}>
          <ul className="flex flex-col divide-y">
            {clients.map((client) => (
              <Client key={client.id} client={client} />
            ))}
          </ul>
        </Disclosure>
      ) : null}
    </li>
  );
}
