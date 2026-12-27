/** One device, found by the uid in the address. */
import { networkDeviceRoutes } from '@homora/contracts';
import { useApiQuery } from '@/lib/server-state';
import { t } from '@/i18n';
import { BackLink } from '../back-link';
import { Loaded } from '../section';
import { DeviceBody } from './device-body';
import { devicesPath } from './device-paths';

export function DeviceScreen({ uid }: { uid: string }) {
  const query = useApiQuery(
    networkDeviceRoutes.get,
    { params: { uid } },
    { refetchInterval: 30_000 },
  );
  return (
    <div className="flex flex-col gap-4">
      <BackLink to={devicesPath} />
      <Loaded query={query} gone={t('netdev.gone')} failure={t('netdev.loadError')}>
        {(device) => <DeviceBody device={device} />}
      </Loaded>
    </div>
  );
}
