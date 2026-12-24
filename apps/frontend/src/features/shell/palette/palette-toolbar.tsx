import { ArrowDownUp, X } from 'lucide-react';
import { Button } from '@homora/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@homora/ui/dropdown-menu';
import { isPlaygroundMode } from '@/lib/runtime-mode';
import { t } from '@/i18n/index';
import type { PaletteSort } from './palette-search';

const SORTS: {
  id: PaletteSort;
  label: 'palette.sortRelevance' | 'palette.sortName' | 'palette.sortStatus';
}[] = [
  { id: 'relevance', label: 'palette.sortRelevance' },
  { id: 'name', label: 'palette.sortName' },
  { id: 'status', label: 'palette.sortStatus' },
];

const chip = 'h-7 shrink-0 px-2 font-mono text-xs pointer-coarse:min-h-11 pointer-coarse:min-w-11';

/** The prefixes as buttons (nobody can guess them on a phone), the sort and, on a phone, close. */
export function PaletteToolbar({
  showFilters,
  onFilter,
  onPickGroup,
  sort,
  onSortChange,
  onClose,
}: {
  showFilters: boolean;
  onFilter: (prefix: string) => void;
  onPickGroup: () => void;
  sort: PaletteSort;
  onSortChange: (sort: PaletteSort) => void;
  onClose: () => void;
}) {
  const current = SORTS.find((item) => item.id === sort)!;
  return (
    <div className="flex items-center justify-between gap-2 border-b px-3 py-2">
      {/* One line that scrolls: wrapped, the filters took a third of a phone. */}
      <div className="flex min-w-0 items-center gap-1 overflow-x-auto">
        {showFilters && (
          <>
            <Button
              type="button"
              variant="outline"
              className={chip}
              onClick={() => onFilter('status:down ')}
            >
              status:down
            </Button>
            <Button
              type="button"
              variant="outline"
              className={chip}
              onClick={() => onFilter('status:up ')}
            >
              status:up
            </Button>
            <Button type="button" variant="outline" className={chip} onClick={onPickGroup}>
              {t('palette.filterGroup')}
            </Button>
            <Button type="button" variant="outline" className={chip} onClick={() => onFilter('>')}>
              {t('palette.filterCommands')}
            </Button>
            {!isPlaygroundMode() && (
              <Button
                type="button"
                variant="outline"
                className={chip}
                onClick={() => onFilter('@')}
              >
                {t('palette.filterInventory')}
              </Button>
            )}
          </>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-1">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              className={chip}
              aria-label={`${t('palette.sort')}: ${t(current.label)}`}
            >
              <ArrowDownUp aria-hidden="true" />
              <span className="max-sm:sr-only">{t(current.label)}</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuRadioGroup
              value={sort}
              onValueChange={(value) => {
                const next = SORTS.find((item) => item.id === value);
                if (next) onSortChange(next.id);
              }}
            >
              {SORTS.map((item) => (
                <DropdownMenuRadioItem key={item.id} value={item.id}>
                  {t(item.label)}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuContent>
        </DropdownMenu>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          className="sm:hidden pointer-coarse:size-11"
          aria-label={t('palette.close')}
          onClick={onClose}
        >
          <X aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}
