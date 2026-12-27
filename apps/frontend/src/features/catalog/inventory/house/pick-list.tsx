/** A list of the things on the plan, to select one without pointing at the drawing. */
import type { ReactNode } from 'react';
import { Button } from '@homora/ui/button';
import { cn } from '@homora/ui/lib/utils';

export function PickList({
  label,
  items,
  selected,
  onPick,
}: {
  label: string;
  items: readonly { id: string; name: string; note?: ReactNode }[];
  selected: string | undefined;
  onPick: (id: string) => void;
}) {
  return (
    <ul aria-label={label} className="m-0 list-none divide-y p-0">
      {items.map((item) => (
        <li key={item.id}>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-pressed={item.id === selected}
            onClick={() => onPick(item.id)}
            className={cn(
              'w-full justify-between font-normal',
              item.id === selected && 'bg-primary/15',
            )}
          >
            <span className="min-w-0 truncate">{item.name}</span>
            {item.note ? (
              <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                {item.note}
              </span>
            ) : null}
          </Button>
        </li>
      ))}
    </ul>
  );
}
