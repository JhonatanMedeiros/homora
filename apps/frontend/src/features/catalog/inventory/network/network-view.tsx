import { inventoryNetworkRoutes } from '@homora/contracts';
import { EmptyNote } from '@/components/empty-note';
import { api } from '@/lib/api-client';
import { useApiQuery } from '@/lib/server-state';
import { t } from '@/i18n/index';
import { AddressSearch } from '../addresses/index';
import { PlanForm } from './network-actions';
import { networkBody, networkFields, networkValues } from './network-forms';
import { NetworkSection } from './network-section';
import { Loaded } from '../section';

export function NetworkView() {
  const query = useApiQuery(inventoryNetworkRoutes.list);
  return (
    <Loaded query={query}>
      {({ networks }) => (
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-muted-foreground">{t('inventory.ipam.intro')}</p>
            <PlanForm
              trigger={t('inventory.ipam.addNetwork')}
              label={t('inventory.ipam.addNetwork')}
              fields={networkFields()}
              initial={networkValues()}
              submit={(values) =>
                api.request(inventoryNetworkRoutes.create, { body: networkBody(values) })
              }
            />
          </div>
          {networks.length === 0 ? <EmptyNote>{t('inventory.ipam.noNetwork')}</EmptyNote> : null}
          {networks.map((network) => (
            <NetworkSection key={network.uid} network={network} />
          ))}
          {networks.length > 0 ? <AddressSearch /> : null}
        </div>
      )}
    </Loaded>
  );
}
