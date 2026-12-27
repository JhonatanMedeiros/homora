/** The devices of the network: search and filters in the address, then what sources offer. */
import { networkDeviceRoutes } from '@homora/contracts';
import { useApiQuery } from '@/lib/server-state';
import { t } from '@/i18n';
import { Loaded } from '../section';
import { DeviceDialog } from './device-dialog';
import { useOpenDevice } from './device-paths';
import { NetworkSources } from './network-sources';
import { DeviceFilters, DeviceTable, useDeviceFilters } from './list/index';

export function DevicesScreen() {
  const filters = useDeviceFilters();
  const list = useApiQuery(
    networkDeviceRoutes.list,
    { query: filters.query },
    { refetchInterval: 30_000, keepPrevious: true },
  );
  const open = useOpenDevice();
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-xl">{t('netdev.title')}</h2>
          <p className="text-sm text-muted-foreground">{t('netdev.hint')}</p>
        </div>
        <DeviceDialog trigger={t('netdev.add')} onSaved={open} />
      </div>
      <DeviceFilters filters={filters} counts={list.data?.counts} />
      {list.data && list.isError ? (
        <p role="alert" className="text-sm">
          {t('netdev.stale')}
        </p>
      ) : null}
      <Loaded query={list} failure={t('netdev.loadError')}>
        {(data) => <DeviceTable data={data} onPage={(page) => filters.set('page', String(page))} />}
      </Loaded>
      <NetworkSources onRegistered={open} />
    </div>
  );
}
