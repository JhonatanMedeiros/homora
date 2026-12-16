import { Input } from '@homora/ui/input';
import { useState } from 'react';
import { inventoryAddressRoutes } from '@homora/contracts';
import { useApiQuery } from '@/lib/server-state';
import { t } from '@/i18n/index';
import { AddressList } from './address-list';
import { Section } from '../section';

/** Every recorded address that matches, across contexts. */
export function AddressSearch() {
  const [q, setQ] = useState('');
  const found = useApiQuery(inventoryAddressRoutes.list, { query: q.trim() ? { q } : {} }).data;
  return (
    <Section title={t('inventory.ipam.allocations')}>
      <Input
        type="search"
        value={q}
        maxLength={120}
        aria-label={t('inventory.ipam.search')}
        placeholder={t('inventory.ipam.search')}
        onChange={(event) => setQ(event.target.value)}
      />
      {found ? (
        <>
          <p aria-live="polite" className="text-sm text-muted-foreground">
            {t('inventory.ipam.found', { count: found.total })}
          </p>
          <AddressList entries={found.addresses} />
        </>
      ) : null}
    </Section>
  );
}
