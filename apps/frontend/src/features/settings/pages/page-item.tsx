import type { FormEvent } from 'react';
import { ArrowDown, ArrowUp, Pencil, Trash2 } from 'lucide-react';
import { PAGE_NAME_MAX } from '@homora/shared';
import { Button } from '@homora/ui/button';
import { Input } from '@homora/ui/input';
import type { PageRow } from '@/features/workspace/home-pages/index';
import { t } from '@/i18n/index';

/** One page of the Home: its name and groups, with the way to move, rename or delete it. */
export function PageItem({
  page,
  index,
  count,
  renaming,
  renameDraft,
  onRenameDraft,
  onSubmitRename,
  onCancelRename,
  onStartRename,
  onMove,
  onDelete,
}: {
  page: PageRow;
  index: number;
  count: number;
  renaming: boolean;
  renameDraft: string;
  onRenameDraft: (name: string) => void;
  onSubmitRename: (event: FormEvent) => void;
  onCancelRename: () => void;
  onStartRename: () => void;
  onMove: (direction: -1 | 1) => void;
  onDelete: () => void;
}) {
  return (
    <li className="flex flex-wrap items-center gap-2 rounded-md border p-2">
      {renaming ? (
        <form className="flex min-w-0 flex-1 flex-wrap gap-2" onSubmit={onSubmitRename}>
          <Input
            aria-label={t('pages.name')}
            className="min-w-0 flex-1"
            maxLength={PAGE_NAME_MAX}
            value={renameDraft}
            autoFocus
            onChange={(event) => onRenameDraft(event.target.value)}
          />
          <Button type="submit" className="pointer-coarse:h-11">
            {t('pages.save')}
          </Button>
          <Button
            type="button"
            variant="ghost"
            className="pointer-coarse:h-11"
            onClick={onCancelRename}
          >
            {t('pages.cancel')}
          </Button>
        </form>
      ) : (
        <>
          <div className="flex min-w-40 flex-1 items-baseline justify-between gap-2">
            <span className="min-w-0 break-words font-medium">{page.name}</span>
            <span className="shrink-0 font-mono text-xs text-muted-foreground">
              {t('pages.groups', { count: page.groups })}
            </span>
          </div>
          <div className="ml-auto flex gap-1">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="pointer-coarse:size-11"
              aria-label={t('pages.moveUp', { name: page.name })}
              disabled={index === 0}
              onClick={() => onMove(-1)}
            >
              <ArrowUp />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="pointer-coarse:size-11"
              aria-label={t('pages.moveDown', { name: page.name })}
              disabled={index === count - 1}
              onClick={() => onMove(1)}
            >
              <ArrowDown />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="pointer-coarse:size-11"
              aria-label={`${t('pages.rename')} ${page.name}`}
              onClick={onStartRename}
            >
              <Pencil />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="pointer-coarse:size-11"
              aria-label={`${t('pages.delete')} ${page.name}`}
              disabled={count < 2}
              onClick={onDelete}
            >
              <Trash2 />
            </Button>
          </div>
        </>
      )}
    </li>
  );
}
