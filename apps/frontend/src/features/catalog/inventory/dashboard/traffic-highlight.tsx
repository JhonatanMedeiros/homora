/** The last 24 hours of the internet interface, when a source records one. */
import { Link } from 'react-router';
import { networkTrafficRoutes, type TrafficDevice, type TrafficSource } from '@homora/contracts';
import { Card, CardContent, CardHeader, CardTitle } from '@homora/ui/card';
import { formatMbps } from '@/lib/data-units';
import { useApiQuery } from '@/lib/server-state';
import { formatTime, t } from '@/i18n';
import { Loaded } from '../section';
import { barsOf, isWan, latestOf, TrafficBars, trafficDeviceLabel } from '../traffic/index';

export function TrafficHighlight({
  source,
  device,
}: {
  source: TrafficSource;
  device: TrafficDevice;
}) {
  const history = useApiQuery(
    networkTrafficRoutes.history,
    { query: { connectionId: source.connectionId, device: device.device, period: '24h' } },
    { refetchInterval: 60_000 },
  );
  const title = isWan(device)
    ? t('netdash.internetTraffic')
    : t('netdash.interfaceTraffic', { device: trafficDeviceLabel(device) });
  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-baseline justify-between gap-2">
        <CardTitle role="heading" aria-level={2}>
          {title}
        </CardTitle>
        <Link
          to="/network/traffic"
          className="rounded-sm text-sm text-muted-foreground underline underline-offset-4 pointer-coarse:inline-flex pointer-coarse:min-h-11 pointer-coarse:items-center"
        >
          {t('netdash.trafficHistory')}
        </Link>
      </CardHeader>
      <CardContent className="flex min-w-0 flex-col gap-3">
        <p className="m-0 text-xs text-muted-foreground">
          {[t('netdash.lastDay'), source.name, source.recording ? '' : t('netdash.recordingOff')]
            .filter(Boolean)
            .join(' · ')}
        </p>
        {history.data && history.isError ? (
          <p role="alert" className="text-sm">
            {t('nettraffic.stale')}
          </p>
        ) : null}
        <Loaded query={history} failure={t('nettraffic.historyError')}>
          {(data) => {
            const bars = barsOf(data);
            if (!latestOf(bars))
              return <p className="text-sm text-muted-foreground">{t('nettraffic.nothing')}</p>;
            return (
              <TrafficBars
                bars={bars}
                formatAt={formatTime}
                label={t('netdash.chartLabel', {
                  down: formatMbps(Math.max(0, ...bars.map((bar) => bar.down ?? 0))),
                  up: formatMbps(Math.max(0, ...bars.map((bar) => bar.up ?? 0))),
                  count: bars.filter((bar) => bar.down === null).length,
                })}
                tableLabel={t('nettraffic.table')}
              />
            );
          }}
        </Loaded>
      </CardContent>
    </Card>
  );
}
