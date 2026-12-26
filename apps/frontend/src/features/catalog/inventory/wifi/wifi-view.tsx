/** Wi-Fi per access point, one section for each source that was allowed to report it. */
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { networkWifiRoutes, type WifiSource } from '@homora/contracts';
import { Button } from '@homora/ui/button';
import { useApiQuery } from '@/lib/server-state';
import { t } from '@/i18n';
import { sourcePollMs } from '../devices/index';
import { Loaded, Section } from '../section';
import { WifiCollection } from './wifi-collection';
import { WifiSourceSection } from './wifi-source';

type Props = {
  /** A figure a kind of connection adds to its own source. */
  figure?: (source: WifiSource) => ReactNode;
  /** Sits between the access points and the collection settings, and waits for neither. */
  children?: ReactNode;
};

export function WifiView({ figure, children }: Props) {
  const wifi = useApiQuery(networkWifiRoutes.list, undefined, { refetchInterval: sourcePollMs });
  const sources = wifi.data?.sources ?? [];
  return (
    <div className="flex min-w-0 flex-col gap-4">
      {wifi.data && wifi.isError ? (
        <p role="alert" className="text-sm">
          {t('netwifi.stale')}
        </p>
      ) : null}
      <Loaded query={wifi} failure={t('netwifi.loadError')}>
        {(data) =>
          data.sources.length === 0 ? (
            <Section title={t('netwifi.noSourceTitle')}>
              <p className="text-sm text-muted-foreground">{t('netwifi.noSource')}</p>
              <Button asChild variant="outline" className="self-start pointer-coarse:h-11">
                <Link to="/manage/integrations">{t('netwifi.addConnection')}</Link>
              </Button>
            </Section>
          ) : (
            <>
              {data.sources
                .filter((source) => source.individual)
                .map((source) => (
                  <WifiSourceSection
                    key={source.connectionId}
                    source={source}
                    extra={figure?.(source)}
                  />
                ))}
            </>
          )
        }
      </Loaded>
      {children}
      {sources.length > 0 ? (
        <>
          <WifiCollection sources={sources} />
          <p className="m-0 text-xs text-muted-foreground">{t('netwifi.hint')}</p>
        </>
      ) : null}
    </div>
  );
}
