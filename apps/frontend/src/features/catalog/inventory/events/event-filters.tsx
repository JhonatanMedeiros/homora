import { useId, type ReactNode } from 'react';
import { NETWORK_EVENT_CATEGORIES, NETWORK_EVENT_PERIODS } from '@homora/shared';
import { Field, FieldLabel } from '@homora/ui/field';
import { ToggleGroup, ToggleGroupItem } from '@homora/ui/toggle-group';
import { FormSelect, FormSelectOption } from '@/components/form-select';
import { t } from '@/i18n';
import type { useEventFilters } from './use-event-filters';

function Choice({
  label,
  value,
  onChange,
  children,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <Field className="w-full sm:w-56">
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <FormSelect
        id={id}
        aria-label={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        {children}
      </FormSelect>
    </Field>
  );
}

export function EventFilters({
  filters,
  devices,
}: {
  filters: ReturnType<typeof useEventFilters>;
  devices: readonly { uid: string; name: string }[];
}) {
  return (
    <div className="flex flex-wrap items-end gap-3">
      <ToggleGroup
        type="single"
        variant="outline"
        spacing={1}
        value={filters.period}
        onValueChange={(value) => value && filters.set('period', value)}
        aria-label={t('netevents.period')}
        className="max-w-full flex-wrap"
      >
        {NETWORK_EVENT_PERIODS.map((item) => (
          <ToggleGroupItem key={item} value={item} className="pointer-coarse:h-11">
            {t(`netevents.period.${item}`)}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      <Choice
        label={t('netevents.category')}
        value={filters.category ?? ''}
        onChange={(value) => filters.set('category', value)}
      >
        <FormSelectOption value="">{t('netevents.category.all')}</FormSelectOption>
        {NETWORK_EVENT_CATEGORIES.map((item) => (
          <FormSelectOption key={item} value={item}>
            {t(`netevents.category.${item}`)}
          </FormSelectOption>
        ))}
      </Choice>
      <Choice
        label={t('netevents.device')}
        value={filters.device ?? ''}
        onChange={(value) => filters.set('device', value)}
      >
        <FormSelectOption value="">{t('netevents.device.all')}</FormSelectOption>
        {devices.map((item) => (
          <FormSelectOption key={item.uid} value={item.uid}>
            {item.name}
          </FormSelectOption>
        ))}
      </Choice>
    </div>
  );
}
