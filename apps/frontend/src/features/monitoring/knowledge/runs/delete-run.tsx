import { toast } from 'sonner';
import type { Run } from '@homora/contracts';
import { FormError } from '@/components/form-error';
import { t } from '@/i18n/index';
import { ConfirmDelete } from '../confirm-delete';
import { useDeleteRun } from './use-run-mutations';

export function DeleteRun({ run, onDeleted }: { run: Run; onDeleted: () => void }) {
  const remove = useDeleteRun(() => {
    toast.success(t('knowledge.run.deleted'));
    onDeleted();
  });
  return (
    <div className="flex flex-col items-start gap-1">
      <ConfirmDelete
        title={t('knowledge.run.deleteTitle')}
        description={t('knowledge.run.deleteConfirm')}
        label={t('knowledge.run.delete')}
        disabled={remove.isPending}
        onConfirm={() => remove.mutate(run.id)}
      />
      <FormError>{remove.error?.message}</FormError>
    </div>
  );
}
