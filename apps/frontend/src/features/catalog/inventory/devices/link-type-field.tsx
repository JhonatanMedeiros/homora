import { Field, FieldLabel } from '@homora/ui/field';
import { useId } from 'react';
import type { DeviceProfileInput } from '@homora/contracts';
import { DEVICE_LINK_TYPES } from '@homora/shared';
import { FormSelect, FormSelectOption } from '@/components/form-select';
import { t } from '@/i18n';
import { linkName } from './device-text';

type LinkType = DeviceProfileInput['linkType'];

export function LinkTypeField({
  value,
  onChange,
}: {
  value: LinkType;
  onChange: (value: LinkType) => void;
}) {
  const id = useId();
  return (
    <Field>
      <FieldLabel htmlFor={id}>{t('netdev.link')}</FieldLabel>
      <FormSelect
        id={id}
        value={value}
        onChange={(event) =>
          onChange(DEVICE_LINK_TYPES.find((item) => item === event.target.value) ?? 'unknown')
        }
      >
        {DEVICE_LINK_TYPES.map((item) => (
          <FormSelectOption key={item} value={item}>
            {linkName(item)}
          </FormSelectOption>
        ))}
      </FormSelect>
    </Field>
  );
}
