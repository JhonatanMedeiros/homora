import { Link } from 'react-router';
import { inventoryRackRoutes } from '@homora/contracts';
import { EmptyNote } from '@/components/empty-note';
import { useApiQuery } from '@/lib/server-state';
import { t } from '@/i18n/index';
import { rackPath } from '../paths';
import { AddRack } from './rack-actions';
import { Loaded, Section } from '../section';
import { placeName } from '../locations/index';
import { TOUCH_LINK } from '../link-class';

export function RacksView() {
  const query = useApiQuery(inventoryRackRoutes.list);
  return (
    <Loaded query={query}>
      {({ racks }) => (
        <Section title={t('inventory.view.racks')} actions={<AddRack />}>
          {racks.length === 0 ? <EmptyNote>{t('inventory.racks.empty')}</EmptyNote> : null}
          <ul className="flex flex-col divide-y">
            {racks.map((rack) => (
              <li key={rack.uid} className="flex flex-col py-2">
                <Link
                  className={`font-medium underline-offset-4 hover:underline ${TOUCH_LINK}`}
                  to={rackPath(rack.uid)}
                >
                  {rack.name}
                </Link>
                <span className="text-sm text-muted-foreground">
                  {[
                    placeName(rack.location),
                    t('inventory.racks.usage', { used: rack.usedU, total: rack.heightU }),
                    t('inventory.racks.largest', { units: rack.largestFreeU }),
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
              </li>
            ))}
          </ul>
        </Section>
      )}
    </Loaded>
  );
}
