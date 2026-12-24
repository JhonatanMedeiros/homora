import { Field, FieldDescription, FieldLabel } from '@homora/ui/field';
import { useId } from 'react';
import { FormSelect, FormSelectOption } from '@/components/form-select';
import { t } from '@/i18n';
import { useChoices } from '../use-choices';

/** The equipment a person says this device runs on or hangs from. */
export function HostField({
  value,
  uid,
  onChange,
}: {
  value: string;
  uid: string | undefined;
  onChange: (hostUid: string) => void;
}) {
  const id = useId();
  const hosts = useChoices().filter((item) => item.kind === 'equipment' && item.uid !== uid);
  return (
    <Field>
      <FieldLabel htmlFor={id}>{t('netdev.host')}</FieldLabel>
      <FormSelect id={id} value={value} onChange={(event) => onChange(event.target.value)}>
        <FormSelectOption value="">{t('inventory.none')}</FormSelectOption>
        {hosts.map((item) => (
          <FormSelectOption key={item.uid} value={item.uid}>
            {item.name}
          </FormSelectOption>
        ))}
      </FormSelect>
      <FieldDescription>{t('netdev.hostHint')}</FieldDescription>
    </Field>
  );
}
