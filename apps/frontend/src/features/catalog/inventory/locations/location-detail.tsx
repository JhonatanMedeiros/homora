import { Link } from 'react-router';
import type { InventoryLocation } from '@homora/contracts';
import { t } from '@/i18n/index';
import { TOUCH_LINK } from '../link-class';
import { EditLocation, RemoveLocation } from './location-actions';
import { inventoryPath } from '../paths';
import { placeName } from './use-locations';

/** The selected place: where it is, what it holds and what can be done with it. */
export function LocationDetail({
  place,
  all,
}: {
  place: InventoryLocation;
  all: readonly InventoryLocation[];
}) {
  return (
    <div
      role="group"
      aria-label={t('inventory.places.details', { name: place.name })}
      className="flex min-w-0 flex-col gap-2 rounded-lg border p-3"
    >
      <div>
        <p className="font-medium break-words">{place.name}</p>
        <p className="text-sm break-words text-muted-foreground">{placeName(place.path)}</p>
      </div>
      <p className="flex flex-wrap gap-x-3 font-mono text-xs text-muted-foreground">
        <span>{t('inventory.places.racks', { count: place.rackCount })}</span>
        <span>{t('inventory.places.items', { count: place.assetCount })}</span>
      </p>
      {place.note ? <p className="text-sm break-words">{place.note}</p> : null}
      <Link
        className={`text-sm underline underline-offset-4 ${TOUCH_LINK}`}
        to={`${inventoryPath}?location=${place.uid}`}
      >
        {t('inventory.places.itemsHere', { name: place.name })}
      </Link>
      <div className="flex flex-wrap gap-2">
        <EditLocation key={`edit-${place.uid}-${place.version}`} place={place} all={all} />
        <RemoveLocation key={`remove-${place.uid}`} place={place} />
      </div>
    </div>
  );
}
