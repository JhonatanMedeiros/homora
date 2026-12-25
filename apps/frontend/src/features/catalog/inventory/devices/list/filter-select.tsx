import { useId } from 'react';
import { Field, FieldLabel } from '@homora/ui/field';
import { FormSelect, FormSelectOption } from '@/components/form-select';
import { t } from '@/i18n';

/** One filter of the list, with "any" as its way out. */
export function FilterSelect({
  label,
  value,
  choices,
  onChange,
}: {
  label: string;
  value: string | undefined;
  choices: readonly (readonly [string, string])[];
  onChange: (value: string) => void;
}) {
  const id = useId();
  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <FormSelect id={id} value={value ?? ''} onChange={(event) => onChange(event.target.value)}>
        <FormSelectOption value="">{t('netdev.any')}</FormSelectOption>
        {choices.map(([option, name]) => (
          <FormSelectOption key={option} value={option}>
            {name}
          </FormSelectOption>
        ))}
      </FormSelect>
    </Field>
  );
}
