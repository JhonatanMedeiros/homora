import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import { Button } from '@homora/ui/button';
import { TableHead, TableHeader, TableRow } from '@homora/ui/table';
import { cn } from '@homora/ui/lib/utils';
import { t } from '@/i18n';
import type { Column, Sort } from './table-model';

const SORT_ICON = { ascending: ArrowUp, descending: ArrowDown, none: ArrowUpDown };

export function ServiceTableHead({
  columns,
  columnName,
  sort,
  onSort,
}: {
  columns: Column[];
  columnName: (column: Column) => string;
  sort: Sort | null;
  onSort: (column: Column) => void;
}) {
  return (
    <TableHeader>
      <TableRow>
        {columns.map((column) => {
          const direction = sort?.column === column ? sort.direction : 'none';
          const Icon = SORT_ICON[direction];
          return (
            <TableHead
              key={column}
              aria-sort={direction}
              className={cn(column === 'name' && 'sticky left-0 z-10 bg-card')}
            >
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="-ml-2 pointer-coarse:h-11"
                title={t('table.sortBy', { column: columnName(column) })}
                onClick={() => onSort(column)}
              >
                {columnName(column)}
                <Icon data-icon="inline-end" className={cn(direction === 'none' && 'opacity-40')} />
              </Button>
            </TableHead>
          );
        })}
      </TableRow>
    </TableHeader>
  );
}
