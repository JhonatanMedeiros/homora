import type { ReactNode } from 'react';
import { FormSelect, FormSelectOption } from '@homora/ui/form-select';
import { Label } from '@homora/ui/label';
import { Switch } from '@homora/ui/switch';

export function Toggle({
  id,
  label,
  checked,
  onChange,
}: {
  id: string;
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <div className="flex items-center gap-2">
      <Switch id={id} checked={checked} onCheckedChange={onChange} />
      <Label htmlFor={id}>{label}</Label>
    </div>
  );
}

export function Choice<T extends string>({
  id,
  label,
  value,
  options,
  name,
  onChange,
}: {
  id: string;
  label: string;
  value: T;
  options: readonly T[];
  name: (value: T) => string;
  onChange: (value: T) => void;
}) {
  return (
    <Field id={id} label={label}>
      <FormSelect id={id} value={value} onChange={(event) => onChange(event.target.value as T)}>
        {options.map((option) => (
          <FormSelectOption key={option} value={option}>
            {name(option)}
          </FormSelectOption>
        ))}
      </FormSelect>
    </Field>
  );
}

export function Field({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <Label htmlFor={id}>{label}</Label>
      {children}
    </div>
  );
}
