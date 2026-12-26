import { useId } from 'react';
import { Field, FieldLabel } from '@homora/ui/field';
import { Input } from '@homora/ui/input';
import { useTypedValue } from './use-typed-value';

/** A length typed in metres, taken when the field is left or Enter is pressed. */
export function MeasureField({
  id,
  label,
  value,
  step,
  onChange,
}: {
  id?: string;
  label: string;
  value: number;
  step: number;
  onChange: (value: number) => void;
}) {
  const own = useId();
  const field = useTypedValue(String(value), (text) => {
    const number = Number(text.replace(',', '.'));
    if (text.trim() !== '' && Number.isFinite(number)) onChange(number);
  });
  return (
    <Field>
      <FieldLabel htmlFor={id ?? own}>{label}</FieldLabel>
      <Input
        id={id ?? own}
        type="number"
        inputMode="decimal"
        step={step}
        min={0}
        value={field.value}
        onChange={(event) => field.type(event.target.value)}
        onBlur={field.commit}
        onKeyDown={(event) => {
          if (event.key === 'Enter') field.commit();
        }}
      />
    </Field>
  );
}
