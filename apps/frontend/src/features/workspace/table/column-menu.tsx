import { ArrowLeft, ArrowRight, Columns3 } from 'lucide-react';
import { Button } from '@homora/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@homora/ui/popover';
import { CheckboxLabel } from '@/components/checkbox-label';
import { t } from '@/i18n';
import { moveColumn, type OptionalColumn, type TablePreferences } from './table-model';

/** Which optional columns the table shows, and in which order. */
export function ColumnMenu({
  preferences,
  columnName,
  onChange,
  onReset,
}: {
  preferences: TablePreferences;
  columnName: (column: OptionalColumn) => string;
  onChange: (next: TablePreferences) => void;
  onReset: () => void;
}) {
  const { order, hidden } = preferences;
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" size="sm" className="self-end pointer-coarse:h-11">
          <Columns3 data-icon="inline-start" />
          {t('table.columns')}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="flex w-72 flex-col gap-2">
        <p className="text-xs text-muted-foreground">{t('table.columnsHint')}</p>
        <ul className="flex flex-col gap-1">
          {order.map((column, index) => (
            <li key={column} className="flex items-center justify-between gap-2">
              <CheckboxLabel
                id={`table-column-${column}`}
                checked={!hidden.includes(column)}
                onChange={(shown) =>
                  onChange({
                    ...preferences,
                    hidden: shown ? hidden.filter((item) => item !== column) : [...hidden, column],
                  })
                }
              >
                <span className="sr-only">{t('table.show', { column: columnName(column) })}</span>
                <span aria-hidden="true">{columnName(column)}</span>
              </CheckboxLabel>
              <span className="flex shrink-0">
                {([-1, 1] as const).map((by) => (
                  <Button
                    key={by}
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    className="pointer-coarse:size-11"
                    disabled={index + by < 0 || index + by >= order.length}
                    aria-label={t(by < 0 ? 'table.moveLeft' : 'table.moveRight', {
                      column: columnName(column),
                    })}
                    onClick={() =>
                      onChange({ ...preferences, order: moveColumn(order, column, by) })
                    }
                  >
                    {by < 0 ? <ArrowLeft /> : <ArrowRight />}
                  </Button>
                ))}
              </span>
            </li>
          ))}
        </ul>
        <Button type="button" variant="outline" className="pointer-coarse:h-11" onClick={onReset}>
          {t('table.reset')}
        </Button>
      </PopoverContent>
    </Popover>
  );
}
