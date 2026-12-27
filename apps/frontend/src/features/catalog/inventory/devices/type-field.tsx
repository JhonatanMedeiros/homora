import { useId } from 'react';
import { DEVICE_TYPES, deviceTypeOf, type DeviceType } from '@homora/shared';
import { Field, FieldDescription, FieldLabel } from '@homora/ui/field';
import { FormSelect, FormSelectOption } from '@/components/form-select';
import { DeviceArt } from '@/components/device-art';
import { t } from '@/i18n';

/** What the person says the device is, with the drawing that follows from it. */
export function TypeField({
  value,
  onChange,
}: {
  value: DeviceType | null;
  onChange: (value: DeviceType | null) => void;
}) {
  const id = useId();
  return (
    <Field>
      <FieldLabel htmlFor={id}>{t('netdev.type')}</FieldLabel>
      <div className="flex items-center gap-2">
        <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-muted">
          <DeviceArt kind={value ?? 'unknown'} className="size-8" />
        </span>
        <FormSelect
          id={id}
          aria-describedby={`${id}-hint`}
          value={value ?? ''}
          onChange={(event) => onChange(deviceTypeOf(event.target.value))}
          className="min-w-0 flex-1"
        >
          <FormSelectOption value="">{t('netdev.type.unset')}</FormSelectOption>
          {DEVICE_TYPES.map((item) => (
            <FormSelectOption key={item} value={item}>
              {t(`netdev.type.${item}`)}
            </FormSelectOption>
          ))}
        </FormSelect>
      </div>
      <FieldDescription id={`${id}-hint`}>{t('netdev.typeHint')}</FieldDescription>
    </Field>
  );
}
