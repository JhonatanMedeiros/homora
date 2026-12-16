import { Button } from '@homora/ui/button';
import { t } from '@/i18n/index';
import { useInventoryAction } from '../use-inventory';

/** Deletes one dated entry that was typed by mistake. */
export function RemoveEntry({ label, run }: { label: string; run: () => Promise<unknown> }) {
  const remove = useInventoryAction(run, { success: t('inventory.saved') });
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      disabled={remove.isPending}
      aria-label={label}
      onClick={() => remove.mutate(null)}
    >
      {t('inventory.delete')}
    </Button>
  );
}
