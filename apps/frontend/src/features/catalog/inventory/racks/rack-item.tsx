import { Button } from '@homora/ui/button';
import { GripVertical } from 'lucide-react';
import { Link } from 'react-router';
import type { RackDetail, RackItem } from '@homora/contracts';
import { t } from '@/i18n/index';
import { AvailabilityLine } from '../availability';
import { useAvailability } from '../use-availability';
import { PlaceDialog } from '../locations/index';
import { unitsLabel } from '../locations/index';
import { assetPath } from '../paths';
import { TOUCH_LINK } from '../link-class';

type Props = {
  rack: RackDetail;
  item: RackItem;
  busy: boolean;
  onStep: (item: RackItem, by: number) => void;
  onRemove: (item: RackItem) => void;
};

export function RackItemCard({ rack, item, busy, onStep, onRemove }: Props) {
  const availability = useAvailability().get(item.assetUid);
  const units = unitsLabel(item.startU, item.heightU);
  return (
    <div className="flex h-full min-w-0 flex-wrap items-center gap-x-3 gap-y-1 rounded-md border border-l-2 border-l-primary bg-card px-2 py-1.5 text-card-foreground">
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        className="cursor-grab text-muted-foreground aria-disabled:opacity-50"
        aria-label={t('inventory.racks.moveHandle', { name: item.name, units })}
        aria-keyshortcuts="ArrowUp ArrowDown"
        // Not `disabled`: that would drop the focus between two presses of an arrow.
        aria-disabled={busy}
        onKeyDown={(event) => {
          if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
          event.preventDefault();
          if (!busy) onStep(item, event.key === 'ArrowUp' ? 1 : -1);
        }}
      >
        <GripVertical />
      </Button>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
          <Link
            className={`font-medium break-words underline-offset-4 hover:underline ${TOUCH_LINK}`}
            to={assetPath(item.assetUid)}
          >
            {item.name}
          </Link>
          <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs text-muted-foreground tabular-nums">
            {units}
          </span>
        </div>
        {(item.manufacturer || item.model) && (
          <span className="block text-xs text-muted-foreground">
            {[item.manufacturer, item.model].filter(Boolean).join(' · ')}
          </span>
        )}
        <AvailabilityLine item={availability} />
      </div>
      <div className="flex flex-wrap gap-2">
        <PlaceDialog
          trigger={t('inventory.racks.position')}
          triggerLabel={t('inventory.racks.positionNamed', { name: item.name })}
          title={t('inventory.racks.positionNamed', { name: item.name })}
          assetUid={item.assetUid}
          rackUid={rack.uid}
          startU={item.startU}
          heightU={item.heightU}
        />
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={busy}
          aria-label={t('inventory.racks.takeOutNamed', { name: item.name })}
          onClick={() => onRemove(item)}
        >
          {t('inventory.racks.takeOut')}
        </Button>
      </div>
    </div>
  );
}
