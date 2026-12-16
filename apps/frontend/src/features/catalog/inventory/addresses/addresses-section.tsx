import { inventoryAddressRoutes, type Asset } from '@homora/contracts';
import { EmptyNote } from '@/components/empty-note';
import { useApiQuery } from '@/lib/server-state';
import { t } from '@/i18n/index';
import { AddressDialog } from './address-dialog';
import { AddressList } from './address-list';
import { Loaded, Section } from '../section';

export function AddressesSection({ asset }: { asset: Asset }) {
  const query = useApiQuery(inventoryAddressRoutes.list, { query: { asset: asset.uid } });
  const open = !asset.archived && asset.lifecycle !== 'retired';
  return (
    <Loaded query={query}>
      {({ addresses }) => (
        <Section
          title={t('inventory.ipam.addresses')}
          actions={open ? <AddressDialog assetUid={asset.uid} /> : undefined}
        >
          {addresses.length === 0 ? <EmptyNote>{t('inventory.ipam.noAddress')}</EmptyNote> : null}
          <AddressList entries={addresses} />
        </Section>
      )}
    </Loaded>
  );
}
