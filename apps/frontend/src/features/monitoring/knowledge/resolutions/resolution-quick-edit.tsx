import { useState } from 'react';
import { toast } from 'sonner';
import type { Resolution } from '@homora/contracts';
import { Button } from '@homora/ui/button';
import { Textarea } from '@homora/ui/textarea';
import { t } from '@/i18n/index';
import { useSaveResolution } from './use-resolution-mutations';

/** Inline quick-edit form for a resolution with toast-based undo. */
export function ResolutionQuickEdit({
  resolution,
  onClose,
}: {
  resolution: Resolution;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState(resolution.solution);
  const save = useSaveResolution(() => {});

  function submit() {
    const trimmed = draft.trim();
    if (!trimmed || trimmed === resolution.solution) {
      onClose();
      return;
    }
    const previous = resolution.solution;
    const baseFields = {
      cause: resolution.cause,
      diagnosis: resolution.diagnosis,
      prevention: resolution.prevention,
    };
    save.mutate(
      {
        target: { id: resolution.id, version: resolution.version },
        fields: { ...baseFields, solution: trimmed },
      },
      {
        onSuccess: (updated) => {
          onClose();
          const nextVersion =
            updated && typeof updated === 'object' && 'version' in updated
              ? Number(updated.version)
              : resolution.version + 1;
          toast.success(t('knowledge.memory.updated'), {
            action: {
              label: t('knowledge.memory.undo'),
              onClick: () => {
                save.mutate(
                  {
                    target: { id: resolution.id, version: nextVersion },
                    fields: { ...baseFields, solution: previous },
                  },
                  {
                    onSuccess: () => toast.success(t('knowledge.memory.reverted')),
                    onError: () => toast.error(t('knowledge.saveError')),
                  },
                );
              },
            },
          });
        },
        onError: () => toast.error(t('knowledge.saveError')),
      },
    );
  }

  return (
    <div className="mt-1 flex flex-col gap-2">
      <Textarea
        aria-label={t('knowledge.solution')}
        rows={3}
        value={draft}
        disabled={save.isPending}
        onChange={(event) => setDraft(event.target.value)}
      />
      <div className="flex flex-wrap gap-2">
        <Button type="button" size="sm" disabled={save.isPending || !draft.trim()} onClick={submit}>
          {save.isPending ? t('knowledge.saving') : t('knowledge.save')}
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={save.isPending}
          onClick={onClose}
        >
          {t('knowledge.cancel')}
        </Button>
      </div>
    </div>
  );
}
