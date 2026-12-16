import { Field, FieldLabel } from '@homora/ui/field';
import { Textarea } from '@homora/ui/textarea';

/** A labelled, bounded multi-line field. */
export function TextAreaField({
  id,
  label,
  value,
  max,
  rows = 3,
  required,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  max: number;
  rows?: number;
  required?: boolean;
  onChange: (value: string) => void;
}) {
  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Textarea
        id={id}
        rows={rows}
        maxLength={max}
        required={required}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </Field>
  );
}
