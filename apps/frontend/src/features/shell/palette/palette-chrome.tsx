import { ChevronLeft } from 'lucide-react';
import { Button } from '@homora/ui/button';
import { Kbd } from '@homora/ui/kbd';
import { t } from '@/i18n/index';
import type { RowContext } from './palette-rows';
import { PaletteToolbar } from './palette-toolbar';

/** Under the input: the way back from a step, or the filters and the sort. */
export function PaletteHeader({
  props,
  palette,
  onBack,
  onFilter,
  onPickGroup,
}: RowContext & {
  onBack: () => void;
  onFilter: (prefix: string) => void;
  onPickGroup: () => void;
}) {
  const { page } = palette;
  if (!page)
    return (
      <PaletteToolbar
        showFilters={!palette.search}
        onFilter={onFilter}
        onPickGroup={onPickGroup}
        sort={palette.sort}
        onSortChange={palette.setSort}
        onClose={() => palette.changeOpen(false)}
      />
    );
  return (
    <div className="flex items-center gap-2 border-b px-3 py-2 text-sm">
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="pointer-coarse:min-h-11"
        onClick={onBack}
      >
        <ChevronLeft aria-hidden="true" />
        {t('palette.back')}
      </Button>
      <span className="truncate font-medium">
        {page.kind === 'service' && props.services.find((item) => item.id === page.id)?.name}
      </span>
    </div>
  );
}

export function PaletteHints() {
  return (
    <div className="hidden flex-wrap items-center gap-1.5 border-t px-3 py-2 text-xs text-muted-foreground md:flex">
      <Kbd>↵</Kbd> {t('palette.hintOpen')}
      <Kbd>→</Kbd> {t('palette.hintActions')}
      <Kbd>⇧ ↵</Kbd> {t('palette.hintCard')}
      <Kbd>Alt ↵</Kbd> {t('palette.hintCopy')}
    </div>
  );
}
