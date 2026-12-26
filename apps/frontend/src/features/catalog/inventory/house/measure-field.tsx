import { useId, useState } from 'react';
import { Field, FieldLabel } from '@homora/ui/field';
import { Input } from '@homora/ui/input';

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
  const [typed, setTyped] = useState<string | null>(null);
  const take = () => {
    const number = Number(typed?.replace(',', '.'));
    if (typed !== null && typed.trim() !== '' && Number.isFinite(number)) onChange(number);
    setTyped(null);
  };
  return (
    <Field>
      <FieldLabel htmlFor={id ?? own}>{label}</FieldLabel>
      <Input
        id={id ?? own}
        type="number"
        inputMode="decimal"
        step={step}
        min={0}
        value={typed ?? String(value)}
        onChange={(event) => setTyped(event.target.value)}
        onBlur={take}
        onKeyDown={(event) => {
          if (event.key === 'Enter') take();
        }}
      />
    </Field>
  );
}
