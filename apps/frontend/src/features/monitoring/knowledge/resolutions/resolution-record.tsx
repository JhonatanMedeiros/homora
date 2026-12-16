import { useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import type { Resolution } from '@homora/contracts';
import { Badge } from '@homora/ui/badge';
import { Button } from '@homora/ui/button';
import { FormError } from '@/components/form-error';
import { formatShortDateTime, t } from '@/i18n/index';
import { ConfirmDelete } from '../confirm-delete';
import { authorName } from '../labels';
import { ResolutionForm } from './resolution-form';
import { useDeleteResolution } from './use-resolution-mutations';

function Part({ title, text }: { title: string; text: string }) {
  if (!text) return null;
  return (
    <div className="flex flex-col gap-1">
      <h3 className="text-sm font-semibold">{title}</h3>
      <p className="max-w-[75ch] text-sm break-words whitespace-pre-wrap">{text}</p>
    </div>
  );
}

function Byline({ resolution }: { resolution: Resolution }) {
  const edited =
    resolution.updatedAt > resolution.createdAt
      ? ` · ${t('knowledge.editedAt', { time: formatShortDateTime(resolution.updatedAt) })}`
      : '';
  return (
    <p className="text-xs text-muted-foreground">
      {t('knowledge.byline', {
        author: authorName(resolution.author),
        time: formatShortDateTime(resolution.createdAt),
      })}
      {edited}
    </p>
  );
}

/** One recorded solution, which can be edited or deleted in place. */
export function ResolutionRecord({
  resolution,
  actions,
  onDeleted,
}: {
  resolution: Resolution;
  /** More things to do with this solution, beside editing and deleting it. */
  actions?: ReactNode;
  onDeleted: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const remove = useDeleteResolution(() => {
    toast.success(t('knowledge.deleted'));
    onDeleted();
  });
  if (editing)
    return (
      <ResolutionForm
        target={{ id: resolution.id, version: resolution.version }}
        initial={resolution}
        onDone={() => setEditing(false)}
        onCancel={() => setEditing(false)}
      />
    );
  return (
    <article className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="secondary">{t(`knowledge.cause.${resolution.cause}`)}</Badge>
        {(resolution.incidentId === null || resolution.monitor.id === null) && (
          <Badge variant="outline">{t('knowledge.sourceMissing')}</Badge>
        )}
      </div>
      <Part title={t('knowledge.solution')} text={resolution.solution} />
      <Part title={t('knowledge.diagnosisShort')} text={resolution.diagnosis} />
      <Part title={t('knowledge.preventionShort')} text={resolution.prevention} />
      <Byline resolution={resolution} />
      <FormError>{remove.error?.message}</FormError>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" size="sm" onClick={() => setEditing(true)}>
          {t('knowledge.edit')}
        </Button>
        <ConfirmDelete
          title={t('knowledge.deleteTitle')}
          description={t('knowledge.deleteConfirm')}
          disabled={remove.isPending}
          onConfirm={() => remove.mutate(resolution.id)}
        />
        {actions}
      </div>
    </article>
  );
}
