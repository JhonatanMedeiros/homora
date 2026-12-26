/** Before there is a floor: what the plan is for, and the first room. */
import type { InventoryLocation } from '@homora/contracts';
import { Button } from '@homora/ui/button';
import { DeviceArt } from '@/components/device-art';
import { EmptyNote } from '@/components/empty-note';
import { t } from '@/i18n';
import { AddLocation } from '../locations/index';

export function EmptyHouse({
  locations,
  onStart,
}: {
  locations: readonly InventoryLocation[];
  onStart: () => void;
}) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-md border bg-card px-4 py-8 text-center">
      <DeviceArt kind="access-point" className="size-20" />
      <h2 className="m-0 text-base font-semibold">{t('house.empty.title')}</h2>
      <p className="m-0 max-w-prose text-sm text-muted-foreground">{t('house.empty.text')}</p>
      <Button type="button" onClick={onStart}>
        {t('house.empty.start')}
      </Button>
      {locations.length === 0 ? (
        <>
          <EmptyNote>{t('house.empty.noLocations')}</EmptyNote>
          <AddLocation all={locations} />
        </>
      ) : null}
    </div>
  );
}
