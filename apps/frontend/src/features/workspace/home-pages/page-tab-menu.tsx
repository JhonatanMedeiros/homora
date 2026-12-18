import { toast } from 'sonner';
import { useState, type FormEvent } from 'react';
import { ArrowLeft, ArrowRight, MoreHorizontal, Pencil, Trash2, Tv } from 'lucide-react';
import { useNavigate } from 'react-router';
import { Button } from '@homora/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@homora/ui/dropdown-menu';
import { DeletePageConfirm, RenamePageDialog } from './page-tab-dialogs';
import { removePage, renamePage, reorderPages, usePages, type PageRow } from './use-pages';
import { t } from '@/i18n';
import { presentPage, TV_PATH } from '@/lib/tv-route';

type Props = {
  /** The page whose tab is selected; the menu acts on it. */
  page: PageRow;
  /** Optional full page list; when omitted, `usePages` loads it. */
  pages?: PageRow[];
  /** Called after a change was saved, so the Home reloads its pages. */
  onChanged: () => unknown | Promise<unknown>;
  /** Optional class for the "..." trigger button (e.g. inside a header pill). */
  triggerClassName?: string;
};

/**
 * "..." next to the selected page tab: rename, move earlier or later, delete. The same actions as
 * Settings → Pages, kept here so a page can be tidied without leaving the Home. Deleting a page
 * that holds groups or widgets asks where they go; nothing is lost silently.
 */
export function PageTabMenu({ page, pages: providedPages, onChanged, triggerClassName }: Props) {
  const navigate = useNavigate();
  const loaded = usePages(providedPages === undefined);
  const pages = providedPages ?? loaded.pages;
  const [renaming, setRenaming] = useState(false);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [moveTo, setMoveTo] = useState('');
  // The Home's page row carries the counts; usePages loads its own list for ordering.
  const index = pages.findIndex((item) => item.id === page.id);
  const current = pages[index] ?? page;
  const holdsContent = current.groups > 0 || (current.widgets ?? 0) > 0;

  async function finish(failure: string | null) {
    if (failure) {
      setError(failure);
      toast.error(failure);
      return false;
    }
    setError('');
    toast.success(t('pages.saved'));
    await onChanged();
    return true;
  }
  async function submitRename(event: FormEvent) {
    event.preventDefault();
    if (await finish(await renamePage(page.id, draft))) setRenaming(false);
  }
  async function move(direction: -1 | 1) {
    const ids = pages.map((item) => item.id);
    const to = index + direction;
    if (index < 0 || to < 0 || to >= ids.length) return;
    [ids[index], ids[to]] = [ids[to]!, ids[index]!];
    await finish(await reorderPages(ids));
  }
  async function confirmDelete() {
    const target = holdsContent ? Number(moveTo) : undefined;
    setDeleting(false);
    await finish(await removePage(page.id, target));
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={t('pages.menu', { name: page.name })}
            className={triggerClassName}
          >
            <MoreHorizontal />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem
            onSelect={() => {
              presentPage(page.id);
              void navigate(TV_PATH);
            }}
          >
            <Tv /> {t('pages.present')}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            onSelect={() => {
              setDraft(page.name);
              setError('');
              setRenaming(true);
            }}
          >
            <Pencil /> {t('pages.rename')}
          </DropdownMenuItem>
          <DropdownMenuItem disabled={index <= 0} onSelect={() => void move(-1)}>
            <ArrowLeft /> {t('pages.moveEarlier')}
          </DropdownMenuItem>
          <DropdownMenuItem
            disabled={index < 0 || index >= pages.length - 1}
            onSelect={() => void move(1)}
          >
            <ArrowRight /> {t('pages.moveLater')}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            variant="destructive"
            disabled={pages.length < 2}
            onSelect={() => {
              setMoveTo(String(pages.find((item) => item.id !== page.id)?.id ?? ''));
              setDeleting(true);
            }}
          >
            <Trash2 /> {t('pages.delete')}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <RenamePageDialog
        open={renaming}
        draft={draft}
        error={error}
        onDraft={setDraft}
        onOpenChange={setRenaming}
        onSubmit={(event) => {
          void submitRename(event);
        }}
      />
      <DeletePageConfirm
        open={deleting}
        page={page}
        pages={pages}
        holdsContent={holdsContent}
        moveTo={moveTo}
        onMoveTo={setMoveTo}
        onOpenChange={setDeleting}
        onConfirm={() => void confirmDelete()}
      />
    </>
  );
}
