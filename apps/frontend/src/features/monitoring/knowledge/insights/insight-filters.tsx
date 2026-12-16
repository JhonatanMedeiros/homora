import { INSIGHT_WINDOWS, type InsightWindow } from '@homora/shared';
import { Field, FieldLabel } from '@homora/ui/field';
import { FormSelect, FormSelectOption } from '@/components/form-select';
import { t } from '@/i18n/index';
import { MonitorFilter } from '../library/index';

export type InsightFilters = { days: InsightWindow; monitorId?: number };

export function InsightFilterFields({
  filters,
  onChange,
}: {
  filters: InsightFilters;
  onChange: (filters: InsightFilters) => void;
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Field>
        <FieldLabel htmlFor="insight-window">{t('knowledge.insights.window')}</FieldLabel>
        <FormSelect
          id="insight-window"
          value={String(filters.days)}
          onChange={(event) =>
            onChange({
              ...filters,
              days: INSIGHT_WINDOWS.find((days) => String(days) === event.target.value) ?? 30,
            })
          }
        >
          {INSIGHT_WINDOWS.map((days) => (
            <FormSelectOption key={days} value={String(days)}>
              {t('knowledge.filter.days', { count: days })}
            </FormSelectOption>
          ))}
        </FormSelect>
      </Field>
      <MonitorFilter
        removed={false}
        value={filters.monitorId === undefined ? '' : `id:${String(filters.monitorId)}`}
        onChange={(value) =>
          onChange({
            ...filters,
            monitorId: value.startsWith('id:') ? Number(value.slice(3)) : undefined,
          })
        }
      />
    </div>
  );
}
