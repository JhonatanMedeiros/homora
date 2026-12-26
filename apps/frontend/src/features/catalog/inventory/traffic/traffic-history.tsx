/** What one interface of a source moved in a period. */
import { useId, useState } from 'react';
import { networkTrafficRoutes, type TrafficSource } from '@homora/contracts';
import type { TrafficPeriod } from '@homora/shared';
import { useApiQuery } from '@/lib/server-state';
import { t } from '@/i18n';
import { Loaded } from '../section';
import { TrafficChart } from './traffic-chart';
import { TrafficFigures } from './traffic-figures';
import { TrafficHeader } from './traffic-header';
import { isWan } from './traffic-series';

export function TrafficHistoryPanel({ source, readAt }: { source: TrafficSource; readAt: number }) {
  const [chosen, setChosen] = useState<string | null>(null);
  const [period, setPeriod] = useState<TrafficPeriod>('24h');
  const id = useId();
  const { connectionId, devices } = source;
  const device =
    devices.find((item) => item.device === chosen) ??
    devices.find((item) => isWan(item)) ??
    devices[0]!;
  const history = useApiQuery(
    networkTrafficRoutes.history,
    { query: { connectionId, device: device.device, period } },
    { refetchInterval: 30_000 },
  );
  return (
    <section aria-labelledby={id} className="flex min-w-0 flex-col gap-3">
      <TrafficHeader
        headingId={id}
        source={source}
        readAt={readAt}
        device={device}
        onDevice={setChosen}
        period={period}
        onPeriod={setPeriod}
        stale={history.data !== undefined && history.isError}
      />
      <Loaded query={history} failure={t('nettraffic.historyError')}>
        {(data) =>
          data.rxBytes === null || data.txBytes === null ? (
            <p className="text-sm text-muted-foreground">{t('nettraffic.nothing')}</p>
          ) : (
            <>
              <TrafficFigures connectionId={connectionId} device={device} history={data} />
              <TrafficChart history={data} />
            </>
          )
        }
      </Loaded>
    </section>
  );
}
