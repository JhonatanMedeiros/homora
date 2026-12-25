/** The last hour of the internet interface, when a source records one. */
import { Link } from 'react-router';
import {
  networkTrafficRoutes,
  type TrafficDevice,
  type TrafficPoint,
  type TrafficSource,
} from '@homora/contracts';
import { Card, CardContent, CardHeader, CardTitle } from '@homora/ui/card';
import { TRAFFIC_LIMITS } from '@homora/shared';
import { formatMbps } from '@/lib/data-units';
import { useApiQuery } from '@/lib/server-state';
import { formatTime, t } from '@/i18n';
import { Loaded } from '../section';
import { TrafficBars, type Minute } from './traffic-bars';
import { isWan } from './use-internet-traffic';

const rate = (bytes: number | null, point: TrafficPoint) =>
  bytes === null || point.coveredMs <= 0 ? null : (bytes * 8_000) / point.coveredMs;

export function TrafficHighlight({
  source,
  device,
}: {
  source: TrafficSource;
  device: TrafficDevice;
}) {
  const history = useApiQuery(
    networkTrafficRoutes.history,
    { query: { connectionId: source.connectionId, device: device.device, period: '1h' } },
    { refetchInterval: 30_000 },
  );
  const title = isWan(device)
    ? t('netdash.internetTraffic')
    : t('netdash.interfaceTraffic', { device: device.device });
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
          {[source.name, source.recording ? '' : t('netdash.recordingOff')]
            .filter(Boolean)
            .join(' · ')}
        </p>
        {history.data && history.isError ? (
          <p role="alert" className="text-sm">
            {t('nettraffic.stale')}
          </p>
        ) : null}
        <Loaded query={history} failure={t('nettraffic.historyError')}>
          {({ points, stepMs, to }) => {
            // The minute under way has nothing yet, which is not a hole in the history.
            const minutes: Minute[] = points
              .filter((point) => point.coveredMs > 0 || point.at + stepMs <= to)
              .map((point) => ({
                at: point.at,
                down: rate(point.rxBytes, point),
                up: rate(point.txBytes, point),
              }));
            let latest: Minute | undefined;
            for (const minute of minutes) if (minute.down !== null) latest = minute;
            if (!latest)
              return <p className="text-sm text-muted-foreground">{t('nettraffic.nothing')}</p>;
            // An old last value is named as such rather than shown as the traffic of now.
            const old = to - latest.at > TRAFFIC_LIMITS.maxGapSeconds * 1000;
            return (
              <>
                <p className="m-0 flex flex-wrap items-baseline gap-x-4 gap-y-1 font-mono tabular-nums">
                  <span className="text-lg font-semibold text-accent-text">
                    <span aria-hidden="true">↓ </span>
                    <span className="sr-only">{t('netdev.download')}: </span>
                    {formatMbps(latest.down!)}
                  </span>
                  <span className="text-lg font-semibold text-info">
                    <span aria-hidden="true">↑ </span>
                    <span className="sr-only">{t('netdev.upload')}: </span>
                    {latest.up === null ? t('netdev.notMeasured') : formatMbps(latest.up)}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {t(old ? 'netdash.lastMeasured' : 'netdash.minuteAverage', {
                      time: formatTime(latest.at),
                    })}
                  </span>
                </p>
                <TrafficBars minutes={minutes} />
              </>
            );
          }}
        </Loaded>
      </CardContent>
    </Card>
  );
}
