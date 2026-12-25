import { Input } from '@homora/ui/input';
import { Field, FieldDescription, FieldLabel } from '@homora/ui/field';
import { FormSelect, FormSelectOption } from '@homora/ui/form-select';
import { ToggleGroup, ToggleGroupItem } from '@homora/ui/toggle-group';
import { MaturityBadge } from '@/components/maturity-badge';
import { t } from '@/i18n/index';
import type { SourceOption } from './capacity-import';

export type Metric = 'cpu' | 'memory' | 'disk';
type StringField = { value: string; set: (value: string) => void };
export function SourceField({
  value,
  set,
  setResource,
  options,
}: StringField & { setResource: (value: string) => void; options: SourceOption[] }) {
  return (
    <Field>
      <FieldLabel htmlFor="capacity-source">{t('capacitySettings.source')}</FieldLabel>
      <FormSelect
        id="capacity-source"
        value={value}
        onChange={(event) => {
          set(event.target.value);
          setResource(event.target.value.startsWith('agent|') ? 'host' : 'node:');
        }}
      >
        <FormSelectOption value="">{t('capacitySettings.chooseSource')}</FormSelectOption>
        {options.map((option) => (
          <FormSelectOption key={option.value} value={option.value}>
            <span className="inline-flex max-w-full flex-wrap items-center gap-x-2 gap-y-1">
              <span>{option.name}</span>
              {option.maturity && <MaturityBadge maturity={option.maturity} />}
            </span>
          </FormSelectOption>
        ))}
      </FormSelect>
      {options.length === 0 && (
        <FieldDescription>{t('capacitySettings.noSources')}</FieldDescription>
      )}
    </Field>
  );
}
export function NameField({ value, set }: StringField) {
  return (
    <Field>
      <FieldLabel htmlFor="capacity-name">{t('capacitySettings.name')}</FieldLabel>
      <Input
        id="capacity-name"
        value={value}
        onChange={(event) => set(event.target.value)}
        required
        maxLength={128}
      />
    </Field>
  );
}
export function MetricField({ value, set }: { value: Metric; set: (value: Metric) => void }) {
  return (
    <Field>
      <FieldLabel id="capacity-metric">{t('capacitySettings.metric')}</FieldLabel>
      <ToggleGroup
        type="single"
        variant="outline"
        aria-labelledby="capacity-metric"
        value={value}
        onValueChange={(next) => {
          if (next === 'cpu' || next === 'memory' || next === 'disk') set(next);
        }}
      >
        {(['cpu', 'memory', 'disk'] as const).map((metric) => (
          <ToggleGroupItem key={metric} value={metric} className="pointer-coarse:min-h-11">
            {t(`capacity.${metric}`)}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </Field>
  );
}
export function ResourceField({ value, set, source }: StringField & { source: string }) {
  return (
    <Field>
      <FieldLabel htmlFor="capacity-resource">{t('capacitySettings.resource')}</FieldLabel>
      <Input
        id="capacity-resource"
        value={value}
        onChange={(event) => set(event.target.value)}
        required
        maxLength={255}
      />
      <FieldDescription>
        {t(
          source.startsWith('integration-host|')
            ? 'capacitySettings.integrationHint'
            : 'capacitySettings.agentHint',
        )}
      </FieldDescription>
    </Field>
  );
}
export function IntervalField({ value, set }: StringField) {
  return (
    <Field>
      <FieldLabel htmlFor="capacity-interval">{t('capacitySettings.interval')}</FieldLabel>
      <Input
        id="capacity-interval"
        type="number"
        min="60"
        max="240"
        step="1"
        required
        value={value}
        onChange={(event) => set(event.target.value)}
      />
      <FieldDescription>{t('capacitySettings.intervalHint')}</FieldDescription>
    </Field>
  );
}
