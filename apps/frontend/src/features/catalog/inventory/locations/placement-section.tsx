import { Link } from 'react-router';
import type { Asset } from '@homora/contracts';
import { Button } from '@homora/ui/button';
import { EmptyNote } from '@/components/empty-note';
import { t } from '@/i18n/index';
import { PlaceDialog } from './place-dialog';
import { unitsLabel, unplace } from './placement';
import { rackPath } from '../paths';
import { Section } from '../section';
import { useInventoryAction } from '../use-inventory';
import { TOUCH_LINK } from '../link-class';

export function PlacementSection({ asset }: { asset: Asset }) {
  const remove = useInventoryAction(() => unplace(asset.uid), { success: t('inventory.saved') });
  const open = !asset.archived && asset.lifecycle !== 'retired';
  const { rack } = asset;
  return (
    <Section
      title={t('inventory.racks.placement')}
      actions={
        open ? (
          <>
            <PlaceDialog
              trigger={t(rack ? 'inventory.racks.position' : 'inventory.racks.place')}
              title={t(rack ? 'inventory.racks.position' : 'inventory.racks.place')}
              assetUid={asset.uid}
              rackUid={rack?.uid}
              startU={rack?.startU}
              heightU={rack?.heightU}
            />
            {rack ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={remove.isPending}
                onClick={() => remove.mutate(null)}
              >
                {t('inventory.racks.takeOut')}
              </Button>
            ) : null}
          </>
        ) : undefined
      }
    >
      {rack ? (
        <p>
          <Link className={`underline underline-offset-4 ${TOUCH_LINK}`} to={rackPath(rack.uid)}>
            {rack.name}
          </Link>{' '}
          {unitsLabel(rack.startU, rack.heightU)}
        </p>
      ) : (
        <EmptyNote>{t('inventory.racks.notPlaced')}</EmptyNote>
      )}
    </Section>
  );
}
