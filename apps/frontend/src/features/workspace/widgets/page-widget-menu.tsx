import { MoreHorizontal } from 'lucide-react';
import { Button } from '@homora/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from '@homora/ui/dropdown-menu';
import type { PageRow } from '@/features/workspace/home-pages/use-pages';
import { t } from '@/i18n';
import type { PageWidget } from './use-page-widget-data';

/** The "..." on a widget card: edit, move to another page or place, remove. */
export function PageWidgetMenu({
  item,
  displayName,
  pages,
  fullPages,
  index,
  count,
  onEdit,
  onMovePage,
  onReorder,
  onRemove,
}: {
  item: PageWidget;
  displayName: string;
  pages: PageRow[];
  fullPages: Set<number>;
  index: number;
  count: number;
  onEdit: () => void;
  onMovePage: (pageId: number) => void;
  onReorder: (to: number) => void;
  onRemove: () => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          className="absolute top-1.5 right-1.5 opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100 data-[state=open]:opacity-100 pointer-coarse:size-11 pointer-coarse:opacity-100"
          aria-label={t('pageWidgets.options', { name: displayName })}
        >
          <MoreHorizontal />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52">
        <DropdownMenuItem disabled={item.version !== 1} onSelect={onEdit}>
          {t('common.edit')}
        </DropdownMenuItem>
        {pages.length > 1 && (
          <DropdownMenuSub>
            <DropdownMenuSubTrigger>{t('pageWidgets.movePage')}</DropdownMenuSubTrigger>
            <DropdownMenuSubContent>
              {pages
                .filter((page) => page.id !== item.pageId)
                .map((page) => (
                  <DropdownMenuItem
                    key={page.id}
                    disabled={item.version !== 1 || fullPages.has(page.id)}
                    onSelect={() => onMovePage(page.id)}
                  >
                    {page.name}
                  </DropdownMenuItem>
                ))}
            </DropdownMenuSubContent>
          </DropdownMenuSub>
        )}
        {count > 1 && (
          <>
            <DropdownMenuItem disabled={index === 0} onSelect={() => onReorder(index - 1)}>
              {t('pageWidgets.moveBefore')}
            </DropdownMenuItem>
            <DropdownMenuItem disabled={index === count - 1} onSelect={() => onReorder(index + 1)}>
              {t('pageWidgets.moveAfter')}
            </DropdownMenuItem>
          </>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onSelect={() => onRemove()}>
          {t('common.remove')}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
