import type { ProbeInput } from '@homora/shared';
import { PROBE_NAME_MAX } from '@homora/shared';
import { Checkbox } from '@homora/ui/checkbox';
import { DialogDescription, DialogHeader, DialogTitle } from '@homora/ui/dialog';
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@homora/ui/field';
import { Input } from '@homora/ui/input';
import { FormError } from '@/components/form-error';
import { t } from '@/i18n';
import { ProbeCheckFields } from './probe-check-fields';
import { ProbeFormFooter } from './probe-form-footer';
import type { ProbeDraft } from './probe-model';
import { useProbeForm } from './use-probe-form';

/** The probe's name, its check and whether the public status page shows it. */
export function ProbeForm({
  draft,
  onCancel,
  onSave,
}: {
  draft: ProbeDraft;
  onCancel: () => void;
  onSave: (id: number | null, input: ProbeInput, isPublic: boolean) => Promise<void>;
}) {
  const { values, change, error, saving, submit } = useProbeForm(draft, onSave);
  return (
    <>
      <DialogHeader className="px-6 pt-6 pb-4">
        <DialogTitle>
          {draft.id === undefined ? t('probes.dialog.addTitle') : t('probes.dialog.editTitle')}
        </DialogTitle>
        <DialogDescription>
          {draft.agent
            ? t('probes.agentHint', { name: draft.agent.name })
            : t('probes.dialog.description')}
        </DialogDescription>
      </DialogHeader>
      <form onSubmit={(event) => void submit(event)} className="flex min-h-0 flex-1 flex-col">
        <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-6 pb-4">
          <FieldGroup className="gap-4">
            <Field>
              <FieldLabel htmlFor="probe-name">{t('probes.field.name')}</FieldLabel>
              <Input
                id="probe-name"
                required
                maxLength={PROBE_NAME_MAX}
                autoComplete="off"
                value={values.name}
                onChange={(event) => change({ name: event.target.value })}
                placeholder={t('probes.field.namePlaceholder')}
              />
            </Field>
            {draft.agent ? null : <ProbeCheckFields values={values} onChange={change} />}
            <Field orientation="horizontal" className="items-start rounded-lg border p-3">
              <Checkbox
                id="probe-public"
                checked={values.isPublic}
                onCheckedChange={(checked) => change({ isPublic: checked === true })}
              />
              <div className="flex flex-col gap-1">
                <FieldLabel htmlFor="probe-public">{t('probes.field.public')}</FieldLabel>
                <FieldDescription>{t('probes.field.publicHint')}</FieldDescription>
              </div>
            </Field>
          </FieldGroup>
          <FormError>{error}</FormError>
        </div>
        <ProbeFormFooter saving={saving} onCancel={onCancel} />
      </form>
    </>
  );
}
