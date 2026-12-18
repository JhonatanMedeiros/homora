import { toast } from 'sonner';
import { useState, type FormEvent } from 'react';
import { MAX_PAGES } from '@homora/shared';
import { FormError } from '@/components/form-error';
import { usePages, type PageRow } from '@/features/workspace/home-pages/index';
import { t } from '@/i18n/index';
import { SettingsGroup } from '@/components/setting-row';
import { AddPageForm } from './add-page-form';
import { DeletePageDialog } from './delete-page-dialog';
import { PageItem } from './page-item';

/** Pages (the tabs of the Home): add, rename, reorder and delete. Saved on the server. */
export function PagesSettings({ onChanged }: { onChanged?: () => void | Promise<void> }) {
  const { pages, loaded, loadFailed, add, rename, remove, reorder } = usePages();
  const [draft, setDraft] = useState('');
  const [renaming, setRenaming] = useState<number | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [deleting, setDeleting] = useState<PageRow | null>(null);
  const [moveTo, setMoveTo] = useState('');
  const [error, setError] = useState('');
  const full = pages.length >= MAX_PAGES;

  async function finish(failure: string | null) {
    setError(failure ?? '');
    if (failure) toast.error(failure);
    else toast.success(t('pages.saved'));
    if (!failure) await onChanged?.();
    return failure === null;
  }
  async function submitAdd(event: FormEvent) {
    event.preventDefault();
    if (await finish(await add(draft))) setDraft('');
  }
  async function submitRename(event: FormEvent) {
    event.preventDefault();
    if (renaming !== null && (await finish(await rename(renaming, renameDraft)))) setRenaming(null);
  }
  async function move(index: number, direction: -1 | 1) {
    const ids = pages.map((page) => page.id);
    const to = index + direction;
    if (to < 0 || to >= ids.length) return;
    [ids[index], ids[to]] = [ids[to], ids[index]];
    await finish(await reorder(ids));
  }
  function askDelete(page: PageRow) {
    setDeleting(page);
    setMoveTo(String(pages.find((item) => item.id !== page.id)?.id ?? ''));
  }
  async function confirmDelete() {
    if (!deleting) return;
    const target = deleting.groups > 0 || (deleting.widgets ?? 0) > 0 ? Number(moveTo) : undefined;
    setDeleting(null);
    await finish(await remove(deleting.id, target));
  }

  return (
    <SettingsGroup id="ui-pages" title={t('pages.title')}>
      <div className="flex flex-col gap-4 p-4">
        <p className="text-sm text-muted-foreground">{t('pages.intro', { max: MAX_PAGES })}</p>
        {loadFailed && <FormError>{t('pages.loadFailed')}</FormError>}
        {loaded && (
          <ul className="flex flex-col gap-2">
            {pages.map((page, index) => (
              <PageItem
                key={page.id}
                page={page}
                index={index}
                count={pages.length}
                renaming={renaming === page.id}
                renameDraft={renameDraft}
                onRenameDraft={setRenameDraft}
                onSubmitRename={(event) => {
                  void submitRename(event);
                }}
                onCancelRename={() => setRenaming(null)}
                onStartRename={() => {
                  setRenaming(page.id);
                  setRenameDraft(page.name);
                }}
                onMove={(direction) => void move(index, direction)}
                onDelete={() => askDelete(page)}
              />
            ))}
          </ul>
        )}
        <AddPageForm
          draft={draft}
          full={full}
          onDraft={setDraft}
          onSubmit={(event) => {
            void submitAdd(event);
          }}
        />
        {full && (
          <p className="text-sm text-muted-foreground">{t('pages.limit', { max: MAX_PAGES })}</p>
        )}
        <FormError>{error}</FormError>
      </div>
      <DeletePageDialog
        deleting={deleting}
        pages={pages}
        moveTo={moveTo}
        onMoveTo={setMoveTo}
        onCancel={() => setDeleting(null)}
        onConfirm={() => void confirmDelete()}
      />
    </SettingsGroup>
  );
}
