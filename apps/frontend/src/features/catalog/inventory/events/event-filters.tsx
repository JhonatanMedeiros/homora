import { useId } from 'react';
import { NETWORK_EVENT_CATEGORIES, NETWORK_EVENT_PERIODS } from '@homora/shared';
import { Field, FieldLabel } from '@homora/ui/field';
import { ToggleGroup, ToggleGroupItem } from '@homora/ui/toggle-group';
import { FormSelect, FormSelectOption } from '@/components/form-select';
import { t } from '@/i18n';
import type { useEventFilters } from './use-event-filters';

const CHIP =
  'data-[state=on]:border-primary data-[state=on]:bg-primary/15 data-[state=on]:text-accent-text pointer-coarse:h-11';

export function EventFilters({
  filters,
  devices,
}: {
  filters: ReturnType<typeof useEventFilters>;
  devices: readonly { uid: string; name: string }[];
}) {
  const id = useId();
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-x-6 gap-y-3">
        <ToggleGroup
          type="single"
          variant="outline"
          spacing={2}
          value={filters.period}
          onValueChange={(value) => value && filters.set('period', value)}
          aria-label={t('netevents.period')}
          className="max-w-full flex-wrap"
        >
          {NETWORK_EVENT_PERIODS.map((item) => (
            <ToggleGroupItem key={item} value={item} className={CHIP}>
              {t(`netevents.period.${item}`)}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <ToggleGroup
          type="single"
          variant="outline"
          spacing={2}
          value={filters.category ?? 'all'}
          onValueChange={(value) => value && filters.set('category', value === 'all' ? '' : value)}
          aria-label={t('netevents.category')}
          className="max-w-full flex-wrap"
        >
          <ToggleGroupItem value="all" className={CHIP}>
            {t('netevents.category.all')}
          </ToggleGroupItem>
          {NETWORK_EVENT_CATEGORIES.map((item) => (
            <ToggleGroupItem key={item} value={item} className={CHIP}>
              {t(`netevents.category.${item}`)}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>
      <Field className="w-full sm:w-64">
        <FieldLabel htmlFor={id}>{t('netevents.device')}</FieldLabel>
        <FormSelect
          id={id}
          aria-label={t('netevents.device')}
          value={filters.device ?? ''}
          onChange={(event) => filters.set('device', event.target.value)}
        >
          <FormSelectOption value="">{t('netevents.device.all')}</FormSelectOption>
          {devices.map((item) => (
            <FormSelectOption key={item.uid} value={item.uid}>
              {item.name}
            </FormSelectOption>
          ))}
        </FormSelect>
      </Field>
    </div>
  );
}
