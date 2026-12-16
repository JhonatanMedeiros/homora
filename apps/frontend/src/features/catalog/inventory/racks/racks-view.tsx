import { inventoryRackRoutes } from '@homora/contracts';
import { EmptyNote } from '@/components/empty-note';
import { useApiQuery } from '@/lib/server-state';
import { t } from '@/i18n/index';
import { AddRack } from './rack-actions';
import { RackRow } from './rack-row';
import { Loaded, Section } from '../section';

export function RacksView() {
  const query = useApiQuery(inventoryRackRoutes.list);
  return (
    <Loaded query={query}>
      {({ racks }) => (
        <Section title={t('inventory.view.racks')} actions={<AddRack />}>
          {racks.length === 0 ? <EmptyNote>{t('inventory.racks.empty')}</EmptyNote> : null}
          <ul className="flex flex-col divide-y">
            {racks.map((rack) => (
              <RackRow key={rack.uid} rack={rack} />
            ))}
          </ul>
        </Section>
      )}
    </Loaded>
  );
}
