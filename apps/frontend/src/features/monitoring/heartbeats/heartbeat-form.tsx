import { Button } from '@homora/ui/button';
import { DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@homora/ui/dialog';
import { Spinner } from '@homora/ui/spinner';
import type { Heartbeat, HeartbeatInput } from '@homora/contracts';
import { FormError } from '@/components/form-error';
import { t } from '@/i18n';
import { HeartbeatFormFields } from './heartbeat-form-fields';
import { HeartbeatPreview } from './heartbeat-preview';
import { useHeartbeatFormValues } from './use-heartbeat-form-values';
import { useHeartbeatFormActions } from './use-heartbeat-form-actions';

export function HeartbeatForm({
  draft,
  preset,
  onClose,
  onSave,
}: {
  draft: Heartbeat | null;
  preset?: HeartbeatInput;
  onClose: () => void;
  onSave: (id: number | null, input: HeartbeatInput) => Promise<void>;
}) {
  const values = useHeartbeatFormValues(draft, preset);
  const actions = useHeartbeatFormActions(values, draft, onClose, onSave);
  return (
    <>
      <DialogHeader>
        <DialogTitle>
          {draft ? t('heartbeat.edit', { name: draft.name }) : t('heartbeat.add')}
        </DialogTitle>
        <DialogDescription>{t('heartbeat.description')}</DialogDescription>
      </DialogHeader>
      <form className="flex flex-col gap-5" onSubmit={(event) => void actions.submit(event)}>
        <HeartbeatFormFields values={values} clearPreview={() => actions.setPreview([])} />
        <Button
          type="button"
          variant="outline"
          disabled={actions.busy !== null}
          onClick={() => void actions.showPreview()}
        >
          {actions.busy === 'preview' && <Spinner data-icon="inline-start" />}
          {t('heartbeat.preview')}
        </Button>
        <HeartbeatPreview preview={actions.preview} values={values} />
        <FormError>{actions.error}</FormError>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" disabled={actions.busy !== null}>
            {actions.busy === 'save' && <Spinner data-icon="inline-start" />}
            {t('heartbeat.save')}
          </Button>
        </DialogFooter>
      </form>
    </>
  );
}
