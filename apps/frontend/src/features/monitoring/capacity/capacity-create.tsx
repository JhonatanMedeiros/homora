import { Button } from '@homora/ui/button';
import { Checkbox } from '@homora/ui/checkbox';
import { Disclosure } from '@homora/ui/disclosure';
import { Field, FieldError, FieldGroup, FieldLabel } from '@homora/ui/field';
import { t } from '@/i18n/index';
import type { SourceOption } from './capacity-import';
import {
  IntervalField,
  MetricField,
  NameField,
  ResourceField,
  SourceField,
} from './capacity-create-fields';
import { useCapacityCreate, type Created } from './use-capacity-create';

export function CapacityCreateForm({
  options,
  onCreated,
}: {
  options: SourceOption[];
  onCreated: Created;
}) {
  const form = useCapacityCreate(onCreated);
  return (
    <form onSubmit={(event) => void form.add(event)} className="flex flex-col gap-4">
      <FieldGroup className="gap-4">
        <SourceField
          value={form.source}
          set={form.setSource}
          setResource={form.setResource}
          options={options}
        />
        <MetricField value={form.metric} set={form.setMetric} />
        <ResourceField value={form.resource} set={form.setResource} source={form.source} />
        <NameField value={form.name} set={form.setName} />
        <Disclosure label={t('capacitySettings.advanced')}>
          <IntervalField value={form.seconds} set={form.setSeconds} />
        </Disclosure>
        <Field orientation="horizontal">
          <Checkbox
            id="capacity-default-rule"
            checked={form.withRule}
            onCheckedChange={(value) => form.setWithRule(value === true)}
          />
          <FieldLabel htmlFor="capacity-default-rule" className="font-normal">
            {t('capacitySettings.withDefaultRule')}
          </FieldLabel>
        </Field>
      </FieldGroup>
      {form.failed && <FieldError>{t('capacitySettings.saveError')}</FieldError>}
      <Button type="submit" className="w-fit" disabled={form.busy || !form.source}>
        {t('capacitySettings.add')}
      </Button>
    </form>
  );
}
