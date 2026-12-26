import { Field, FieldDescription, FieldLabel } from '@homora/ui/field';
import { useId } from 'react';
import { FormSelect, FormSelectOption } from '@/components/form-select';
import { t } from '@/i18n';
import { useChoices } from '../use-choices';

/** Equipment already in the inventory can become a device without a second record. */
export function StartFrom({ value, onChange }: { value: string; onChange: (uid: string) => void }) {
  const id = useId();
  // A record that is already a device would only be refused on saving.
  const equipment = useChoices().filter((item) => item.kind === 'equipment' && !item.device);
  return (
    <Field>
      <FieldLabel htmlFor={id}>{t('netdev.startFrom')}</FieldLabel>
      <FormSelect id={id} value={value} onChange={(event) => onChange(event.target.value)}>
        <FormSelectOption value="">{t('netdev.newDevice')}</FormSelectOption>
        {equipment.map((item) => (
          <FormSelectOption key={item.uid} value={item.uid}>
            {item.name}
          </FormSelectOption>
        ))}
      </FormSelect>
      {value ? <FieldDescription>{t('netdev.fromEquipmentHint')}</FieldDescription> : null}
    </Field>
  );
}
