import type { GridEntry } from '@/features/workspace/summary/use-summary-grid';
import { ArrowDown, ArrowUp, Pencil, X } from 'lucide-react';
import { useState, type ComponentProps } from 'react';
import type { SummaryPhoneItem } from '@homora/shared';
import { Button } from '@homora/ui/button';
import { cn } from '@homora/ui/lib/utils';
import { step } from '@/features/workspace/summary/model';
import { t } from '@/i18n';

export type PhoneProps = {
  entries: GridEntry[];
  items: SummaryPhoneItem[];
  editing: boolean;
  onChange: (items: SummaryPhoneItem[]) => void;
};

/** A square outline button that a finger can hit. */
function IconAction(props: Omit<ComponentProps<typeof Button>, 'type' | 'variant' | 'size'>) {
  return <Button type="button" variant="outline" size="icon" className="size-11" {...props} />;
}

/** Edit, move up, move down and remove, for one widget while arranging. */
function ArrangeControls({
  entry,
  first,
  last,
  onMove,
  onRemove,
}: {
  entry: GridEntry;
  first: boolean;
  last: boolean;
  onMove: (delta: -1 | 1) => void;
  onRemove: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      <span className="min-w-28 flex-1 truncate text-sm font-medium">{entry.title}</span>
      <div className="ml-auto flex gap-2">
        {entry.onEdit && (
          <IconAction
            aria-label={t('summarygrid.editNamed', { name: entry.title })}
            onClick={entry.onEdit}
          >
            <Pencil />
          </IconAction>
        )}
        <IconAction
          disabled={first}
          aria-label={t('summarygrid.up', { name: entry.title })}
          onClick={() => onMove(-1)}
        >
          <ArrowUp />
        </IconAction>
        <IconAction
          disabled={last}
          aria-label={t('summarygrid.down', { name: entry.title })}
          onClick={() => onMove(1)}
        >
          <ArrowDown />
        </IconAction>
        <IconAction
          aria-label={t('summarygrid.removeNamed', { name: entry.title })}
          onClick={onRemove}
        >
          <X />
        </IconAction>
      </div>
    </div>
  );
}

/** Moving and removing widgets in the column, announced to screen readers. */
function useColumnArranging(
  entries: GridEntry[],
  items: SummaryPhoneItem[],
  onChange: PhoneProps['onChange'],
) {
  const [message, setMessage] = useState('');
  const shown = new Set(entries.map((entry) => entry.id));
  const move = (id: number, title: string, delta: -1 | 1) => {
    const next = step(items, id, delta, (item) => shown.has(item.widgetId));
    onChange(next);
    const order = next.filter((item) => shown.has(item.widgetId));
    setMessage(
      t('summarygrid.moved', {
        name: title,
        position: order.findIndex((item) => item.widgetId === id) + 1,
        total: order.length,
      }),
    );
  };
  const remove = (entry: GridEntry) => {
    entry.onRemove();
    setMessage(t('summarygrid.removed', { name: entry.title }));
  };
  return { message, move, remove };
}

/** The Summary on a phone: one column in its own order. Arranging reorders and removes. */
export function SummaryColumn({ entries, items, editing, onChange }: PhoneProps) {
  const { message, move, remove } = useColumnArranging(entries, items, onChange);
  return (
    <>
      <ul data-homora="summary-grid" className="m-0 flex list-none flex-col gap-4 p-0">
        {entries.map((entry, index) => (
          <li
            key={entry.id}
            data-widget={entry.id}
            data-widget-type={entry.type}
            className={cn(
              'flex min-w-0 flex-col gap-2',
              !editing && '[&:has([data-homora=capacity-empty])]:hidden',
              editing && 'rounded-xl border border-dashed border-primary/60 p-2',
            )}
          >
            {editing && (
              <ArrangeControls
                entry={entry}
                first={index === 0}
                last={index === entries.length - 1}
                onMove={(delta) => move(entry.id, entry.title, delta)}
                onRemove={() => remove(entry)}
              />
            )}
            {/* Arranging shows only the headings' size of each widget, so the order is easy to see. */}
            <div
              inert={editing}
              className={cn('flex min-w-0 flex-col gap-4', editing && 'max-h-28 overflow-hidden')}
            >
              {entry.node}
            </div>
          </li>
        ))}
      </ul>
      <p aria-live="polite" className="sr-only">
        {message}
      </p>
    </>
  );
}
