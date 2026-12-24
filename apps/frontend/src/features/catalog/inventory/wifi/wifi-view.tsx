/** Wi-Fi per access point, one card for each source that can report it. */
import { Link } from 'react-router';
import { networkWifiRoutes } from '@homora/contracts';
import { Button } from '@homora/ui/button';
import { useApiQuery } from '@/lib/server-state';
import { t } from '@/i18n';
import { sourcePollMs } from '../devices/index';
import { Loaded, Section } from '../section';
import { WifiSourceCard } from './wifi-source';

export function WifiView() {
  const wifi = useApiQuery(networkWifiRoutes.list, undefined, { refetchInterval: sourcePollMs });
  return (
    <div className="flex flex-col gap-4">
      <div>
        <h2 className="text-xl">{t('netwifi.title')}</h2>
        <p className="text-sm text-muted-foreground">{t('netwifi.hint')}</p>
      </div>
      <Loaded query={wifi} failure={t('netwifi.loadError')}>
        {({ sources }) =>
          sources.length === 0 ? (
            <Section title={t('netwifi.noSourceTitle')}>
              <p className="text-sm text-muted-foreground">{t('netwifi.noSource')}</p>
              <Button asChild variant="outline" className="self-start pointer-coarse:h-11">
                <Link to="/manage/integrations">{t('netwifi.addConnection')}</Link>
              </Button>
            </Section>
          ) : (
            sources.map((source) => <WifiSourceCard key={source.connectionId} source={source} />)
          )
        }
      </Loaded>
    </div>
  );
}
