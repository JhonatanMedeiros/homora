/** An access point: clients, their bands and signal, and who they were in the last reading. */
import { Link } from 'react-router';
import type { NetworkReading, WifiClient } from '@homora/contracts';
import { DEVICE_BANDS } from '@homora/shared';
import { Disclosure } from '@homora/ui/disclosure';
import { cn } from '@homora/ui/lib/utils';
import { DeviceArt } from '@/components/device-art';
import { t } from '@/i18n';
import { bandName, DeviceIcon, devicePath, signalText } from '../devices/index';
import { signalBands } from './reading-counts';

type AccessPoint = NetworkReading['accessPoints'][number];

function Client({ client }: { client: WifiClient }) {
  const name = client.hostname ?? client.address ?? client.mac ?? t('netdev.unnamed');
  return (
    <li className="flex min-w-0 items-center gap-2.5 py-2">
      <DeviceIcon
        icon={client.device?.icon ?? ''}
        name={client.device?.name ?? name}
        type={client.device?.deviceType ?? null}
      />
      <div className="min-w-0">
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
      </div>
    </li>
  );
}

const BAND_COLOR = {
  '2.4': 'bg-info',
  '5': 'bg-accent-text',
  '6': 'bg-foreground/60',
  unknown: 'bg-muted-foreground/40',
} as const;

type Count = (count: number) => string;

function Bands({ clients, show }: { clients: AccessPoint['clients']; show: Count }) {
  const bands = [...DEVICE_BANDS, ...(clients.unknown > 0 ? (['unknown'] as const) : [])];
  return (
    <div className="flex flex-col gap-1.5">
      <div aria-hidden="true" className="flex h-2.5 gap-0.5 overflow-hidden rounded-full bg-muted">
        {bands.map((band) =>
          clients[band] > 0 ? (
            <span key={band} className={BAND_COLOR[band]} style={{ flexGrow: clients[band] }} />
          ) : null,
        )}
      </div>
      <ul
        aria-label={t('netwifi.bands')}
        className="m-0 flex list-none flex-wrap gap-x-3 gap-y-1 p-0 text-xs"
      >
        {bands.map((band) => (
          <li key={band} className="flex items-center gap-1.5">
            <span aria-hidden="true" className={cn('size-2.5 rounded-xs', BAND_COLOR[band])} />
            {band === 'unknown' ? t('netwifi.unknownBand') : bandName(band)}
            <span className="font-mono tabular-nums">{show(clients[band])}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Signal({
  clients,
  total,
  atLeast,
}: {
  clients: readonly WifiClient[];
  total: number;
  atLeast: boolean;
}) {
  const bands = signalBands(clients);
  if (bands.measured === 0)
    return <p className="text-sm text-muted-foreground">{t('netwifi.signalUnreported')}</p>;
  // Clients the reading counted and did not list may be in any band.
  const show: Count = (count) =>
    atLeast || clients.length < total ? t('netwifi.atLeast', { count }) : String(count);
  const figures = [
    ['netwifi.good', bands.good],
    ['netwifi.fair', bands.fair],
    ['netwifi.weak', bands.weak],
  ] as const;
  return (
    <div className="flex flex-col gap-1">
      <dl className="m-0 grid grid-cols-3 gap-2">
        {figures.map(([label, count]) => (
          <div key={label} className="min-w-0">
            <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
              {label === 'netwifi.weak' && count > 0 ? (
                <span aria-hidden="true" className="size-2 rounded-full bg-warning" />
              ) : null}
              {t(label)}
            </dt>
            <dd className="m-0 font-mono tabular-nums">{show(count)}</dd>
          </div>
        ))}
      </dl>
      {bands.unmeasured > 0 || clients.length < total ? (
        <p className="text-xs text-muted-foreground">
          {[
            bands.unmeasured > 0 ? t('netwifi.noDbm', { count: bands.unmeasured }) : '',
            clients.length < total ? t('netwifi.listed', { listed: clients.length, total }) : '',
          ]
            .filter(Boolean)
            .join(' · ')}
        </p>
      ) : null}
    </div>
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
  // Off the network with nothing listed, there was nobody to ask: that is not a zero.
  const unread = point.state !== 'connected' && total === 0;
  const show: Count = (count) => (atLeast ? t('netwifi.atLeast', { count }) : String(count));
  return (
    <li className="flex min-w-0 flex-col gap-3 rounded-xl border bg-card p-3">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            aria-hidden="true"
            className="flex size-12 shrink-0 items-center justify-center rounded-lg bg-muted"
          >
            <DeviceArt kind="access-point" className="size-10" />
          </span>
          <div className="min-w-0">
            <h3 className="m-0 font-medium break-words">{point.name}</h3>
            <p className="m-0 text-xs text-muted-foreground">{t(`netwifi.state.${point.state}`)}</p>
          </div>
        </div>
        <p className="m-0 shrink-0 text-right">
          <span className="block font-mono text-2xl font-semibold tabular-nums">
            {counted && !unread ? show(total) : '—'}
          </span>
          <span className="block text-xs text-muted-foreground">{t('netwifi.wifiClients')}</span>
        </p>
      </div>
      {unread ? (
        <p className="rounded-lg border border-dashed p-2 text-xs text-muted-foreground">
          {t('netwifi.notConnectedUnread')}
        </p>
      ) : null}
      {counted && !unread ? <Bands clients={point.clients} show={show} /> : null}
      {counted && total > 0 ? <Signal clients={clients} total={total} atLeast={atLeast} /> : null}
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
