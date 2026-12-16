import { Link } from 'react-router';
import { EmptyNote } from '@/components/empty-note';
import { t } from '@/i18n/index';
import { AddLocation, EditLocation, RemoveLocation } from './location-actions';
import { inventoryPath } from '../paths';
import { Loaded, Section } from '../section';
import { useLocations } from './use-locations';
import { TOUCH_LINK } from '../link-class';

export function LocationsView() {
  const query = useLocations();
  return (
    <Loaded query={query}>
      {({ locations }) => (
        <Section title={t('inventory.view.locations')} actions={<AddLocation all={locations} />}>
          {locations.length === 0 ? <EmptyNote>{t('inventory.places.empty')}</EmptyNote> : null}
          <ul className="flex flex-col divide-y">
            {locations.map((place) => (
              <li
                key={place.uid}
                className="flex flex-wrap items-center justify-between gap-2 py-2"
                style={{ paddingInlineStart: `${(place.path.length - 1) * 1.25}rem` }}
              >
                <div className="min-w-0">
                  <span className="break-words">{place.name}</span>
                  <span className="flex flex-wrap gap-x-3 text-sm text-muted-foreground">
                    <Link
                      className={`underline underline-offset-4 ${TOUCH_LINK}`}
                      to={`${inventoryPath}?location=${place.uid}`}
                    >
                      {t('inventory.places.itemsHere', { name: place.name })}
                    </Link>
                    <span>{t('inventory.places.racks', { count: place.rackCount })}</span>
                  </span>
                  {place.note ? (
                    <span className="block text-sm break-words">{place.note}</span>
                  ) : null}
                </div>
                <div className="flex gap-2">
                  <EditLocation place={place} all={locations} />
                  <RemoveLocation place={place} />
                </div>
              </li>
            ))}
          </ul>
        </Section>
      )}
    </Loaded>
  );
}
