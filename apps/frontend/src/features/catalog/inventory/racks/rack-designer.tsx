import type { RackDetail, RackItem } from '@homora/contracts';
import { t } from '@/i18n/index';
import { PlaceDialog } from '../locations/index';
import { place, unitsLabel, unplace } from '../locations/index';
import { RackElevation } from './rack-elevation';
import { Section } from '../section';
import { useInventoryAction } from '../use-inventory';

export function RackDesigner({ rack }: { rack: RackDetail }) {
  const move = useInventoryAction((input: { item: RackItem; startU: number }) =>
    place(input.item.assetUid, {
      rackUid: rack.uid,
      startU: input.startU,
      heightU: input.item.heightU,
    }),
  );
  const remove = useInventoryAction((item: RackItem) => unplace(item.assetUid), {
    success: t('inventory.saved'),
  });
  const error = move.error ?? remove.error;
  return (
    <Section
      title={t('inventory.racks.front')}
      actions={
        <PlaceDialog
          trigger={t('inventory.racks.place')}
          title={t('inventory.racks.place')}
          rackUid={rack.uid}
          startU={rack.free[0]?.startU}
        />
      }
    >
      <p className="text-sm">
        {t('inventory.racks.usage', { used: rack.usedU, total: rack.heightU })}{' '}
        {rack.free.length === 0
          ? t('inventory.racks.full')
          : t('inventory.racks.freeRuns', {
              runs: rack.free.map((run) => unitsLabel(run.startU, run.heightU)).join(', '),
              largest: rack.largestFreeU,
            })}
      </p>
      <p className="text-sm text-muted-foreground">{t('inventory.racks.howToMove')}</p>
      <p role="alert" className="text-sm font-medium text-destructive empty:hidden">
        {error?.message}
      </p>
      <p aria-live="polite" className="sr-only">
        {move.isSuccess && move.variables
          ? t('inventory.racks.moved', {
              name: move.variables.item.name,
              units: unitsLabel(move.variables.startU, move.variables.item.heightU),
            })
          : ''}
      </p>
      <RackElevation
        rack={rack}
        busy={move.isPending || remove.isPending}
        onMove={(item, startU) => {
          remove.reset();
          if (startU !== item.startU) move.mutate({ item, startU });
        }}
        onRemove={(item) => {
          move.reset();
          remove.mutate(item);
        }}
      />
    </Section>
  );
}
