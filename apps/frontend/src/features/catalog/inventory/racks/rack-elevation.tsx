import { cn } from '@homora/ui/lib/utils';
import { useState } from 'react';
import type { RackDetail, RackItem } from '@homora/contracts';
import { t } from '@/i18n/index';
import { RackItemCard } from './rack-item';

type Props = {
  rack: RackDetail;
  busy: boolean;
  onMove: (item: RackItem, startU: number) => void;
  onRemove: (item: RackItem) => void;
};

/**
 * The front of the rack, highest unit first. Items can be dragged to another unit, stepped with the
 * arrow keys on their handle, or positioned by number.
 */
export function RackElevation({ rack, busy, onMove, onRemove }: Props) {
  const [dragged, setDragged] = useState<string | null>(null);
  const row = (unit: number) => rack.heightU - unit + 1;
  const units = Array.from({ length: rack.heightU }, (_, index) => rack.heightU - index);
  const drop = (unit: number) => {
    const item = rack.items.find((held) => held.assetUid === dragged);
    setDragged(null);
    // The unit dropped on becomes the item's lowest one, moved down if it would stick out.
    if (item) onMove(item, Math.max(1, Math.min(unit, rack.heightU - item.heightU + 1)));
  };
  return (
    <div
      className="grid grid-cols-[3rem_minmax(0,1fr)] gap-x-2 gap-y-1"
      style={{ gridTemplateRows: `repeat(${rack.heightU}, minmax(2.75rem, auto))` }}
    >
      {units.map((unit) => (
        <span
          key={`n${unit}`}
          aria-hidden="true"
          className="col-start-1 self-center text-right text-sm text-muted-foreground"
          style={{ gridRow: row(unit) }}
        >
          U{unit}
        </span>
      ))}
      {units.map((unit) => (
        <div
          key={`c${unit}`}
          aria-hidden="true"
          data-unit={unit}
          className={cn('col-start-2 rounded-md border border-dashed', dragged && 'bg-muted/50')}
          style={{ gridRow: row(unit) }}
          onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => {
            event.preventDefault();
            drop(unit);
          }}
        />
      ))}
      <ul className="contents" aria-label={t('inventory.racks.contents', { name: rack.name })}>
        {rack.items.map((item) => (
          <li
            key={item.assetUid}
            draggable={!busy}
            // Deferred: changing the dragged element during the start event cancels the drag.
            onDragStart={(event) => {
              event.dataTransfer.setData('text/plain', item.assetUid);
              setTimeout(() => setDragged(item.assetUid), 0);
            }}
            onDragEnd={() => setDragged(null)}
            className={cn('col-start-2 min-w-0', dragged && 'pointer-events-none opacity-70')}
            style={{ gridRow: `${row(item.startU + item.heightU - 1)} / span ${item.heightU}` }}
          >
            <RackItemCard
              rack={rack}
              item={item}
              busy={busy}
              onStep={(held, by) => onMove(held, held.startU + by)}
              onRemove={onRemove}
            />
          </li>
        ))}
      </ul>
    </div>
  );
}
