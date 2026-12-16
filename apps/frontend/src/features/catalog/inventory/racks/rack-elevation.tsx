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
  const [hoverUnit, setHoverUnit] = useState<number | null>(null);
  const draggedItem = dragged ? rack.items.find((held) => held.assetUid === dragged) : undefined;
  const row = (unit: number) => rack.heightU - unit + 1;
  const units = Array.from({ length: rack.heightU }, (_, index) => rack.heightU - index);
  const targetStart =
    draggedItem && hoverUnit !== null
      ? Math.max(1, Math.min(hoverUnit, rack.heightU - draggedItem.heightU + 1))
      : null;
  const inTargetSpan = (unit: number) =>
    targetStart !== null &&
    draggedItem !== undefined &&
    unit >= targetStart &&
    unit < targetStart + draggedItem.heightU;
  const drop = (unit: number) => {
    const item = rack.items.find((held) => held.assetUid === dragged);
    setDragged(null);
    setHoverUnit(null);
    // The unit dropped on becomes the item's lowest one, moved down if it would stick out.
    if (item) onMove(item, Math.max(1, Math.min(unit, rack.heightU - item.heightU + 1)));
  };
  return (
    <div
      className="grid grid-cols-[3.25rem_minmax(0,1fr)] gap-x-2 gap-y-1 rounded-lg border bg-muted/20 p-2"
      style={{ gridTemplateRows: `repeat(${rack.heightU}, minmax(2.75rem, auto))` }}
    >
      {units.map((unit) => (
        <span
          key={`n${unit}`}
          aria-hidden="true"
          className={cn(
            'col-start-1 self-center border-r pr-2 text-right font-mono text-xs tabular-nums',
            inTargetSpan(unit) ? 'font-semibold text-accent-text' : 'text-muted-foreground',
          )}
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
          className={cn(
            'col-start-2 rounded-md border border-dashed border-border/80 transition-colors',
            dragged && !inTargetSpan(unit) && 'bg-muted/40',
            inTargetSpan(unit) && 'border-solid border-primary bg-primary/15',
          )}
          style={{ gridRow: row(unit) }}
          onDragOver={(event) => {
            event.preventDefault();
            if (hoverUnit !== unit) setHoverUnit(unit);
          }}
          onDragLeave={() => {
            if (hoverUnit === unit) setHoverUnit(null);
          }}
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
            onDragEnd={() => {
              setDragged(null);
              setHoverUnit(null);
            }}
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
