import { Checkbox } from '@homora/ui/checkbox';
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@homora/ui/field';
import { Input } from '@homora/ui/input';
import { Textarea } from '@homora/ui/textarea';
import { useId, type HTMLAttributes } from 'react';
import { FormSelect, FormSelectOption } from '@/components/form-select';

export type FieldSpec = {
  name: string;
  label: string;
  type?: 'text' | 'textarea' | 'date' | 'select' | 'checkbox';
  hint?: string;
  required?: boolean;
  options?: readonly { value: string; label: string }[];
  inputMode?: HTMLAttributes<HTMLInputElement>['inputMode'];
  maxLength?: number;
};
/** Every value travels as text; a checkbox is `'true'` or empty. */
export type FieldValues = Record<string, string>;

type Props = { field: FieldSpec; value: string; onChange: (value: string) => void };

function Control({ id, field, value, onChange }: Props & { id: string }) {
  if (field.type === 'textarea')
    return (
      <Textarea
        id={id}
        value={value}
        maxLength={field.maxLength}
        onChange={(event) => onChange(event.target.value)}
      />
    );
  if (field.type === 'select')
    return (
      <FormSelect id={id} value={value} onChange={(event) => onChange(event.target.value)}>
        {field.options?.map((option) => (
          <FormSelectOption key={option.value} value={option.value}>
            {option.label}
          </FormSelectOption>
        ))}
      </FormSelect>
    );
  return (
    <Input
      id={id}
      type={field.type === 'date' ? 'date' : 'text'}
      inputMode={field.inputMode}
      required={field.required}
      maxLength={field.maxLength}
      value={value}
      onChange={(event) => onChange(event.target.value)}
    />
  );
}

function RecordField({ field, value, onChange }: Props) {
  const id = useId();
  if (field.type === 'checkbox')
    return (
      // The box sits inside its label, so the whole row is the target.
      <FieldLabel className="items-center gap-2 pointer-coarse:min-h-11">
        <Checkbox
          checked={value === 'true'}
          onCheckedChange={(checked) => onChange(checked === true ? 'true' : '')}
        />
        {field.label}
      </FieldLabel>
    );
  return (
    <Field>
      <FieldLabel htmlFor={id}>{field.label}</FieldLabel>
      <Control id={id} field={field} value={value} onChange={onChange} />
      {field.hint ? <FieldDescription>{field.hint}</FieldDescription> : null}
    </Field>
  );
}

/** A plain list of labelled controls described by data. */
export function RecordFields({
  fields,
  values,
  onChange,
}: {
  fields: readonly FieldSpec[];
  values: FieldValues;
  onChange: (name: string, value: string) => void;
}) {
  return (
    <FieldGroup>
      {fields.map((field) => (
        <RecordField
          key={field.name}
          field={field}
          value={values[field.name] ?? ''}
          onChange={(value) => onChange(field.name, value)}
        />
      ))}
    </FieldGroup>
  );
}
