import type { SubnetDetail } from '@homora/contracts';
import { EmptyNote } from '@/components/empty-note';
import { t } from '@/i18n';
import { AddressList } from './address-list';
import { Gaps } from './gaps';
import { Section } from './section';

export function SubnetAllocations({ addresses, unrecorded }: SubnetDetail) {
  return (
    <>
      <Section title={t('inventory.ipam.allocations')}>
        {addresses.length === 0 ? <EmptyNote>{t('inventory.ipam.noAddress')}</EmptyNote> : null}
        <AddressList entries={addresses} />
      </Section>
      <Gaps gaps={unrecorded} />
    </>
  );
}
