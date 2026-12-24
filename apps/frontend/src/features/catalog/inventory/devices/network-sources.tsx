import { networkSourceRoutes } from '@homora/contracts';
import { useApiQuery } from '@/lib/server-state';
import { t } from '@/i18n';
import { Loaded } from '../section';
import { DeviceDialog } from './device-dialog';
import { SourcesPanel } from './sources-panel';
import { WaitingReadings } from './waiting-readings';

/** What connected sources offer: readings to claim, and each source's consent. */
export function NetworkSources({ onRegistered }: { onRegistered: (uid: string) => void }) {
  const sources = useApiQuery(networkSourceRoutes.list, undefined, { refetchInterval: 30_000 });
  return (
    <Loaded query={sources} failure={t('netdev.loadError')}>
      {(data) => (
        <>
          <WaitingReadings
            items={data.unlinked}
            action={(sighting) => (
              <DeviceDialog
                variant="outline"
                trigger={t('netdev.registerIt')}
                sighting={sighting}
                onSaved={onRegistered}
              />
            )}
          />
          <SourcesPanel sources={data.sources} />
        </>
      )}
    </Loaded>
  );
}
