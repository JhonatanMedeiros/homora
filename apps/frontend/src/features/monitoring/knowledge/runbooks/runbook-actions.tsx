import { Link } from 'react-router';
import { toast } from 'sonner';
import type { Runbook } from '@homora/contracts';
import { Button } from '@homora/ui/button';
import { CopyButton } from '@/components/copy-button';
import { FormError } from '@/components/form-error';
import { t } from '@/i18n/index';
import { ConfirmDelete } from '../confirm-delete';
import { editRunbookPath } from '../paths';
import { useArchiveRunbook, useDeleteRunbook } from './use-runbook-mutations';

/** Why a runbook cannot be deleted, so the person knows what to do about it. */
function Blockers({ runbook }: { runbook: Runbook }) {
  return (
    <>
      {runbook.runCount > 0 && (
        <p className="text-sm text-muted-foreground">
          {t('knowledge.runbook.keptByRuns', { count: runbook.runCount })}
        </p>
      )}
      {runbook.referencedBy.length > 0 && (
        <p className="text-sm text-muted-foreground">
          {t('knowledge.runbook.keptByLinks', {
            titles: runbook.referencedBy.map((item) => item.title).join(', '),
          })}
        </p>
      )}
    </>
  );
}

export function RunbookActions({
  runbook,
  onDeleted,
}: {
  runbook: Runbook;
  onDeleted: () => void;
}) {
  const archive = useArchiveRunbook();
  const remove = useDeleteRunbook(() => {
    toast.success(t('knowledge.runbook.deleted'));
    onDeleted();
  });
  const kept = runbook.runCount > 0 || runbook.referencedBy.length > 0;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        <Button asChild variant="outline" size="sm">
          <Link to={editRunbookPath(runbook.id)}>{t('knowledge.edit')}</Link>
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={archive.isPending}
          onClick={() => archive.mutate(runbook)}
        >
          {runbook.archivedAt === null
            ? t('knowledge.runbook.archive')
            : t('knowledge.runbook.restore')}
        </Button>
        <CopyButton
          size="sm"
          text={`[${runbook.content.title}](runbook:${runbook.uid})`}
          label={t('knowledge.runbook.copyReference')}
        />
        <ConfirmDelete
          title={t('knowledge.runbook.deleteTitle')}
          description={t('knowledge.runbook.deleteConfirm')}
          disabled={kept || remove.isPending}
          onConfirm={() => remove.mutate(runbook.id)}
        />
      </div>
      <Blockers runbook={runbook} />
      <FormError>{archive.error?.message ?? remove.error?.message}</FormError>
    </div>
  );
}
