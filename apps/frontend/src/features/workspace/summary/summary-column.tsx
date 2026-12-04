import type { GridEntry } from '@/features/workspace/summary/use-summary-grid';
import { ArrowDown, ArrowUp, Pencil, X } from 'lucide-react';
import { useState } from 'react';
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

/** The Summary on a phone: one column in its own order. Arranging reorders and removes. */
export function SummaryColumn({ entries, items, editing, onChange }: PhoneProps) {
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
              editing && 'rounded-xl border border-dashed border-primary/60 p-2',
            )}
          >
            {editing && (
              <div className="flex flex-wrap items-center justify-end gap-2">
                <span className="min-w-28 flex-1 truncate text-sm font-medium">{entry.title}</span>
                <div className="ml-auto flex gap-2">
                  {entry.onEdit && (
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      className="size-11"
                      aria-label={t('summarygrid.editNamed', { name: entry.title })}
                      onClick={entry.onEdit}
                    >
                      <Pencil />
                    </Button>
                  )}
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="size-11"
                    disabled={index === 0}
                    aria-label={t('summarygrid.up', { name: entry.title })}
                    onClick={() => move(entry.id, entry.title, -1)}
                  >
                    <ArrowUp />
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="size-11"
                    disabled={index === entries.length - 1}
                    aria-label={t('summarygrid.down', { name: entry.title })}
                    onClick={() => move(entry.id, entry.title, 1)}
                  >
                    <ArrowDown />
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="size-11"
                    aria-label={t('summarygrid.removeNamed', { name: entry.title })}
                    onClick={() => remove(entry)}
                  >
                    <X />
                  </Button>
                </div>
              </div>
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
