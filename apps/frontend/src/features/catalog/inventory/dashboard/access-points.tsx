/** Each access point of the latest readings: how many are on it and how many hear it weakly. */
import { Link } from 'react-router';
import { Radio } from 'lucide-react';
import { networkWifiRoutes, type WifiSource } from '@homora/contracts';
import { Card, CardContent, CardHeader, CardTitle } from '@homora/ui/card';
import { cn } from '@homora/ui/lib/utils';
import { WEAK_SIGNAL_DBM } from '@homora/shared';
import { useApiQuery } from '@/lib/server-state';
import { t } from '@/i18n';
import { sourcePollMs } from '../devices/index';
import { Loaded } from '../section';

type Point = NonNullable<NonNullable<WifiSource['collection']>['reading']>['accessPoints'][number];

function Row({ source, point }: { source: WifiSource; point: Point }) {
  const reading = source.collection!.reading!;
  const current = source.collection!.current;
  const clients = source.clients.filter((client) => client.accessPointId === point.id);
  const measured = clients.filter((client) => client.signalDbm !== null);
  const weak = measured.filter((client) => client.signalDbm! <= WEAK_SIGNAL_DBM).length;
  const count = Object.values(point.clients).reduce((sum, value) => sum + value, 0);
  const connected = point.state === 'connected';
  const signal = () => {
    if (!current) return t('netdash.old');
    if (!connected) return t(`netwifi.state.${point.state}`);
    if (measured.length === 0) return t('netdash.signalUnknown');
    return weak > 0 ? t('netdash.weak', { count: weak }) : t('netdash.noWeak');
  };
  const dot = () => {
    if (!current || (!connected && point.state !== 'disconnected'))
      return 'ring-[1.5px] ring-muted-foreground ring-inset';
    if (!connected) return 'bg-destructive';
    return weak > 0 ? 'bg-warning' : 'bg-success';
  };
  return (
    <li className="flex items-center justify-between gap-3">
      <span className="flex min-w-0 items-center gap-2.5">
        <span className="grid size-8 shrink-0 place-items-center rounded-md bg-muted">
          <Radio aria-hidden="true" className="size-4" />
        </span>
        <span className="flex min-w-0 flex-col">
          <span className="break-words">{point.name}</span>
          <span className="text-xs text-muted-foreground">{signal()}</span>
        </span>
      </span>
      <span className="flex shrink-0 items-center gap-2 text-xs">
        <span aria-hidden="true" className={cn('size-2 rounded-full', dot())} />
        {reading.wireless === null ? t('netdash.clientsUnknown') : t('netdash.clients', { count })}
      </span>
    </li>
  );
}

export function AccessPoints() {
  const wifi = useApiQuery(networkWifiRoutes.list, undefined, { refetchInterval: sourcePollMs });
  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-baseline justify-between gap-2">
        <CardTitle role="heading" aria-level={2}>
          {t('netdash.accessPoints')}
        </CardTitle>
        <Link
          to="/network/wifi"
          className="rounded-sm text-sm text-muted-foreground underline underline-offset-4 pointer-coarse:inline-flex pointer-coarse:min-h-11 pointer-coarse:items-center"
        >
          {t('netdash.openWifi')}
        </Link>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {wifi.data && wifi.isError ? (
          <p role="alert" className="text-sm">
            {t('netdash.stale')}
          </p>
        ) : null}
        <Loaded query={wifi} failure={t('netwifi.loadError')}>
          {({ sources }) => {
            const rows = sources.flatMap((source) =>
              (source.collection?.reading?.accessPoints ?? []).map((point) => ({ source, point })),
            );
            if (rows.length === 0)
              return <p className="text-sm text-muted-foreground">{t('netdash.noAccessPoints')}</p>;
            return (
              <ul className="m-0 flex list-none flex-col gap-3 p-0 text-sm">
                {rows.map(({ source, point }) => (
                  <Row key={`${source.connectionId}:${point.id}`} source={source} point={point} />
                ))}
              </ul>
            );
          }}
        </Loaded>
      </CardContent>
    </Card>
  );
}
