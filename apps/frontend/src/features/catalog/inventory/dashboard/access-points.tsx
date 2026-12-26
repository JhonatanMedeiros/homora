/** Each access point of the latest readings: how many are on it and how many hear it weakly. */
import { Link } from 'react-router';
import { networkWifiRoutes, type WifiSource } from '@homora/contracts';
import { Card, CardContent, CardHeader, CardTitle } from '@homora/ui/card';
import { useApiQuery } from '@/lib/server-state';
import { t } from '@/i18n';
import { CollectionStatus, sourcePollMs } from '../devices/index';
import { Loaded } from '../section';
import { noAccessPointText } from '../wifi/index';
import { AccessPointRow } from './access-point-row';

/** A source with no access point to show: not read yet, not readable, or none to report. */
function Unlisted({ source }: { source: WifiSource }) {
  const { collection } = source;
  const reading = collection?.reading;
  return (
    <div className="flex flex-col gap-1 text-sm text-muted-foreground">
      {reading ? (
        <p className="break-words">
          {[
            `${source.name}: ${noAccessPointText(reading)}`,
            collection.current ? '' : t('netdash.old'),
          ]
            .filter(Boolean)
            .join(' · ')}
        </p>
      ) : (
        <>
          <p className="break-words">{source.name}</p>
          <CollectionStatus collection={collection} />
        </>
      )}
    </div>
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
            // A source that is already collecting says why it lists none.
            const without = sources.filter(
              (source) => source.individual && !source.collection?.reading?.accessPoints.length,
            );
            if (rows.length === 0 && without.length === 0)
              return <p className="text-sm text-muted-foreground">{t('netdash.noAccessPoints')}</p>;
            return (
              <>
                {rows.length > 0 ? (
                  <ul className="m-0 flex list-none flex-col gap-3 p-0 text-sm">
                    {rows.map(({ source, point }) => (
                      <AccessPointRow
                        key={`${source.connectionId}:${point.id}`}
                        source={source}
                        point={point}
                      />
                    ))}
                  </ul>
                ) : null}
                {without.map((source) => (
                  <Unlisted key={source.connectionId} source={source} />
                ))}
              </>
            );
          }}
        </Loaded>
      </CardContent>
    </Card>
  );
}
