import { Field, FieldGroup, FieldLabel } from '@homora/ui/field';
import { useId } from 'react';
import { IMPORT_FIELDS, type ImportField } from '@homora/contracts';
import { FormSelect, FormSelectOption } from '@/components/form-select';
import { t } from '@/i18n/index';
import { fieldName, type ImportMapping } from './import-file';

function Column({
  field,
  headers,
  value,
  onChange,
}: {
  field: ImportField;
  headers: readonly string[];
  value: number | undefined;
  onChange: (column: number | undefined) => void;
}) {
  const id = useId();
  return (
    <Field>
      <FieldLabel htmlFor={id}>{fieldName(field)}</FieldLabel>
      <FormSelect
        id={id}
        value={value === undefined ? '' : String(value)}
        onChange={({ target }) => onChange(target.value === '' ? undefined : Number(target.value))}
      >
        <FormSelectOption value="">{t('inventory.import.ignore')}</FormSelectOption>
        {headers.map((header, column) => (
          // oxlint-disable-next-line react/no-array-index-key -- the position is the column
          <FormSelectOption key={column} value={String(column)}>
            {header || t('inventory.import.column', { number: column + 1 })}
          </FormSelectOption>
        ))}
      </FormSelect>
    </Field>
  );
}

/** Which column of the file fills each field. */
export function ImportColumns({
  headers,
  mapping,
  onChange,
}: {
  headers: readonly string[];
  mapping: ImportMapping;
  onChange: (mapping: ImportMapping) => void;
}) {
  return (
    <FieldGroup className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {IMPORT_FIELDS.map((field) => (
        <Column
          key={field}
          field={field}
          headers={headers}
          value={mapping[field]}
          onChange={(column) => onChange({ ...mapping, [field]: column })}
        />
      ))}
    </FieldGroup>
  );
}
