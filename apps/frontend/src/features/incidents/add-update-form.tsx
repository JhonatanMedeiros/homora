import { INCIDENT_PHASES } from '@homora/shared';
import { FormError } from '@/components/form-error';
import { Button } from '@homora/ui/button';
import { Spinner } from '@homora/ui/spinner';
import { t } from '@/i18n';
import { addUpdate } from './incident-updates-model';
import { UpdateFields } from './update-fields';
import { useUpdateSubmit } from './use-update-submit';

/** Adds an update with any phase; on a measured incident it is a note. */
export function AddUpdateForm({
  serviceId,
  incidentId,
  onAdded,
}: {
  serviceId: number;
  incidentId: number;
  onAdded: () => void;
}) {
  const form = useUpdateSubmit(
    (draft) => addUpdate(serviceId, incidentId, draft),
    { done: t('incident.updates.added'), error: t('incident.updates.addError') },
    onAdded,
  );
  return (
    <form
      onSubmit={form.onSubmit}
      className="flex flex-col gap-4 border-t pt-4"
      aria-label={t('incident.updates.add')}
    >
      <UpdateFields
        idPrefix="incident-update"
        draft={form.draft}
        phases={INCIDENT_PHASES}
        onChange={form.setDraft}
      />
      <FormError>{form.error}</FormError>
      <Button type="submit" className="self-end" disabled={form.blocked}>
        {form.saving && <Spinner />}
        {form.saving ? t('incident.updates.adding') : t('incident.updates.add')}
      </Button>
    </form>
  );
}
