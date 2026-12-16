import type { FormEvent } from 'react';
import { Plus } from 'lucide-react';
import { PAGE_NAME_MAX } from '@homora/shared';
import { Button } from '@homora/ui/button';
import { Input } from '@homora/ui/input';
import { t } from '@/i18n/index';

/** A name and a button for a new page; both are off once the limit is reached. */
export function AddPageForm({
  draft,
  full,
  onDraft,
  onSubmit,
}: {
  draft: string;
  full: boolean;
  onDraft: (name: string) => void;
  onSubmit: (event: FormEvent) => void;
}) {
  return (
    <form className="flex flex-wrap gap-2" onSubmit={onSubmit}>
      <Input
        aria-label={t('pages.name')}
        className="min-w-0 flex-1"
        maxLength={PAGE_NAME_MAX}
        value={draft}
        disabled={full}
        placeholder={t('pages.name')}
        onChange={(event) => onDraft(event.target.value)}
      />
      <Button type="submit" disabled={full || !draft.trim()} className="pointer-coarse:h-11">
        <Plus />
        {t('pages.add')}
      </Button>
    </form>
  );
}
