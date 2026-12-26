/** Interface traffic over time, one panel for each source with a history, then the recording. */
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { networkTrafficRoutes, type TrafficSource } from '@homora/contracts';
import { Button } from '@homora/ui/button';
import { useApiQuery } from '@/lib/server-state';
import { t } from '@/i18n';
import { Loaded, Section } from '../section';
import { TrafficHistoryPanel } from './traffic-history';
import { TrafficRecording } from './traffic-source';

/** The first reading starts as soon as recording does; after it they come once a minute. */
const pollMs = (data: { sources: readonly TrafficSource[] } | undefined) =>
  data?.sources.some((source) => source.recording && source.collects && !source.attemptedAt)
    ? 3_000
    : 30_000;

function NoSource() {
  return (
    <Section title={t('nettraffic.noSourceTitle')}>
      <p className="text-sm text-muted-foreground">{t('nettraffic.noSource')}</p>
      <div className="flex flex-wrap gap-2">
        <Button asChild variant="outline" className="pointer-coarse:h-11">
          <Link to="/manage/integrations">{t('nettraffic.addConnection')}</Link>
        </Button>
        <Button asChild variant="ghost" className="pointer-coarse:h-11">
          <Link to="/network/internet">{t('nettraffic.speedTests')}</Link>
        </Button>
      </div>
    </Section>
  );
}

/** `children` sit between what was measured and its recording, and do not wait for either. */
export function TrafficView({ children }: { children?: ReactNode }) {
  const traffic = useApiQuery(networkTrafficRoutes.sources, undefined, { refetchInterval: pollMs });
  const sources = traffic.data?.sources ?? [];
  const readAt = traffic.dataUpdatedAt;
  const recorded = sources.filter((source) => source.devices.length > 0);
  return (
    <div className="flex min-w-0 flex-col gap-4">
      {traffic.data && traffic.isError ? (
        <p role="alert" className="text-sm">
          {t('nettraffic.stale')}
        </p>
      ) : null}
      <Loaded query={traffic} failure={t('nettraffic.loadError')}>
        {(data) =>
          data.sources.length === 0 ? (
            <NoSource />
          ) : (
            <>
              {/* A source with nothing recorded leads with the way to start. */}
              <TrafficRecording
                sources={data.sources.filter((source) => source.devices.length === 0)}
                readAt={readAt}
              />
              {recorded.map((source) => (
                <TrafficHistoryPanel key={source.connectionId} source={source} readAt={readAt} />
              ))}
            </>
          )
        }
      </Loaded>
      {children}
      <TrafficRecording sources={recorded} readAt={readAt} />
    </div>
  );
}
