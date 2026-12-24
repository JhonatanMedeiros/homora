/** Interface traffic over time, one card for each source that can be recorded. */
import { Link } from 'react-router';
import { networkTrafficRoutes, type TrafficSource } from '@homora/contracts';
import { Button } from '@homora/ui/button';
import { useApiQuery } from '@/lib/server-state';
import { t } from '@/i18n';
import { Loaded, Section } from '../section';
import { TrafficSourceCard } from './traffic-source';

/** The first reading starts as soon as recording does; after it they come once a minute. */
const pollMs = (data: { sources: readonly TrafficSource[] } | undefined) =>
  data?.sources.some((source) => source.recording && source.collects && !source.attemptedAt)
    ? 3_000
    : 30_000;

export function TrafficView() {
  const traffic = useApiQuery(networkTrafficRoutes.sources, undefined, { refetchInterval: pollMs });
  return (
    <div className="flex flex-col gap-4">
      <div>
        <h2 className="text-xl">{t('nettraffic.title')}</h2>
        <p className="text-sm text-muted-foreground">{t('nettraffic.hint')}</p>
      </div>
      <Loaded query={traffic} failure={t('nettraffic.loadError')}>
        {({ sources }) =>
          sources.length === 0 ? (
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
          ) : (
            sources.map((source) => (
              <TrafficSourceCard
                key={source.connectionId}
                source={source}
                readAt={traffic.dataUpdatedAt}
              />
            ))
          )
        }
      </Loaded>
    </div>
  );
}
