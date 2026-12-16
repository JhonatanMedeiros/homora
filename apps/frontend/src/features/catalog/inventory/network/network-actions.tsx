import { t } from '@/i18n/index';
import { ConfirmDialog } from '../confirm-dialog';
import { FormDialog } from '../form-dialog';
import type { FieldSpec, FieldValues } from '../records/index';
import { useInventoryAction } from '../use-inventory';

/** Add or edit one entry of the address plan. */
export function PlanForm({
  trigger,
  label,
  fields,
  initial,
  submit,
}: {
  trigger: string;
  label: string;
  fields: readonly FieldSpec[];
  initial: FieldValues;
  submit: (values: FieldValues) => Promise<unknown>;
}) {
  return (
    <FormDialog
      trigger={trigger}
      triggerLabel={label}
      title={label}
      success={t('inventory.saved')}
      fields={fields}
      initial={initial}
      submit={submit}
    />
  );
}

export function PlanRemove({
  name,
  hint,
  run,
  disabled = false,
}: {
  name: string;
  hint: string;
  run: () => Promise<unknown>;
  disabled?: boolean;
}) {
  const remove = useInventoryAction(run, { success: t('inventory.saved') });
  const label = t('inventory.deleteNamed', { name });
  return (
    <ConfirmDialog
      trigger={t('inventory.delete')}
      triggerLabel={label}
      title={label}
      description={hint}
      confirm={t('inventory.delete')}
      destructive
      disabled={disabled}
      action={{ ...remove, mutate: (done) => remove.mutate(null, { onSuccess: done }) }}
    />
  );
}
