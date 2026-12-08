import { Field, FieldDescription, FieldLabel } from '@homora/ui/field';
import { FormSelect, FormSelectOption } from '@homora/ui/form-select';
import { availabilityRanges, type AvailabilityRange } from '../../../monitoring.js';
import { useWidgetHost } from '../../../ui/host.js';
import { type AvailabilityConfig } from '../definition.js';
import { useTargetOptions } from './use-reading.js';

export function Editor({
  config,
  onChange,
}: {
  config: AvailabilityConfig;
  onChange: (config: AvailabilityConfig) => void;
}) {
  const { t, monitoring } = useWidgetHost();
  const options = useTargetOptions(monitoring?.readTargets);
  const missingCurrent =
    Boolean(config.target) &&
    !options.loading &&
    !options.error &&
    !options.targets.some((item) => item.name === config.target);

  return (
    <div className="flex flex-col gap-3">
      <Field>
        <FieldLabel htmlFor="availability-target">{t('availabilityWidget.target')}</FieldLabel>
        <FormSelect
          id="availability-target"
          value={config.target}
          onChange={(event) => onChange({ ...config, target: event.target.value })}
        >
          <FormSelectOption value="">{t('availabilityWidget.targetPlaceholder')}</FormSelectOption>
          {missingCurrent && (
            <FormSelectOption value={config.target}>{config.target}</FormSelectOption>
          )}
          {options.targets.map((item) => (
            <FormSelectOption key={`${item.isService ? 's' : 'p'}:${item.name}`} value={item.name}>
              {`${item.name} (${t(item.isHeartbeat ? 'availabilityWidget.kind.heartbeat' : item.isService ? 'availabilityWidget.kind.service' : 'availabilityWidget.kind.probe')})`}
            </FormSelectOption>
          ))}
        </FormSelect>
        <FieldDescription>{t('availabilityWidget.targetHelp')}</FieldDescription>
        {options.error && (
          <p role="alert" className="text-xs text-destructive">
            {t('availabilityWidget.targetLoadError')}
          </p>
        )}
        {missingCurrent && (
          <p role="status" className="text-xs text-muted-foreground">
            {t('availabilityWidget.targetNotInList')}
          </p>
        )}
      </Field>

      <Field>
        <FieldLabel htmlFor="availability-range">{t('availabilityWidget.range')}</FieldLabel>
        <FormSelect
          id="availability-range"
          value={config.range}
          onChange={(event) =>
            onChange({ ...config, range: event.target.value as AvailabilityRange })
          }
        >
          {availabilityRanges.map((range) => (
            <FormSelectOption key={range} value={range}>
              {t(`availabilityWidget.range.${range}`)}
            </FormSelectOption>
          ))}
        </FormSelect>
      </Field>
    </div>
  );
}
