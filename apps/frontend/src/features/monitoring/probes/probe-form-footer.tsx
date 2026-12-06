import { Button } from '@homora/ui/button';
import { DialogFooter } from '@homora/ui/dialog';
import { Spinner } from '@homora/ui/spinner';
import { t } from '@/i18n';

/** Cancel and save, fixed at the bottom of the probe dialog. */
export function ProbeFormFooter({ saving, onCancel }: { saving: boolean; onCancel: () => void }) {
  return (
    <DialogFooter className="shrink-0 flex-row justify-end gap-2 border-t px-6 py-4 max-sm:pb-[max(1rem,env(safe-area-inset-bottom))]">
      <Button type="button" variant="outline" onClick={onCancel}>
        {t('common.cancel')}
      </Button>
      <Button type="submit" disabled={saving} className="max-sm:flex-1">
        {saving && <Spinner />}
        {saving ? t('probes.saving') : t('probes.save')}
      </Button>
    </DialogFooter>
  );
}
