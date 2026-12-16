import type { AlertRoutingRule } from '@homora/contracts';
import { Checkbox } from '@homora/ui/checkbox';
import { Field, FieldGroup, FieldLabel, FieldLegend, FieldSet } from '@homora/ui/field';
import { t } from '@/i18n/index';
import { alertEventLabel } from '../alert-labels';

type Selector = AlertRoutingRule['selector'];
export type SelectorOption = { id: number; name: string };
type Option = { value: string; label: string };

function sourceOptions(options: SelectorOption[], selected: number[]): Option[] {
  const ids = new Set(options.map((item) => item.id));
  return [
    ...options.map((item) => ({ value: String(item.id), label: item.name })),
    ...selected
      .filter((id) => !ids.has(id))
      .map((id) => ({ value: String(id), label: t('alertRules.missingReference', { id }) })),
  ];
}

function OptionGroup({
  id,
  title,
  options,
  selected,
  onChange,
  scrollable = false,
}: {
  id: string;
  title: string;
  options: Option[];
  selected: string[];
  onChange: (values: string[]) => void;
  scrollable?: boolean;
}) {
  return (
    <FieldSet className="gap-2">
      <FieldLegend variant="label">{title}</FieldLegend>
      <FieldGroup
        data-slot="checkbox-group"
        className={scrollable ? 'max-h-60 overflow-y-auto' : undefined}
      >
        {options.map((option) => (
          <Field key={option.value} orientation="horizontal" className="w-fit">
            <FieldLabel
              className="items-center pointer-coarse:min-h-11"
              htmlFor={`${id}-${option.value}`}
            >
              <Checkbox
                id={`${id}-${option.value}`}
                checked={selected.includes(option.value)}
                disabled={selected.length >= 100 && !selected.includes(option.value)}
                onCheckedChange={(checked) =>
                  onChange(
                    checked === true
                      ? [...selected, option.value]
                      : selected.filter((value) => value !== option.value),
                  )
                }
              />
              <span>{option.label}</span>
            </FieldLabel>
          </Field>
        ))}
      </FieldGroup>
    </FieldSet>
  );
}

type SelectorProps = {
  value: Selector;
  onChange: (value: Selector) => void;
  monitors: SelectorOption[];
  groups: SelectorOption[];
};

function SourceFields({ value, onChange, monitors, groups }: SelectorProps) {
  return (
    <>
      <OptionGroup
        id="silence-monitors"
        scrollable
        title={t('alertCenter.silence.monitors')}
        options={sourceOptions(monitors, value.monitorIds ?? [])}
        selected={(value.monitorIds ?? []).map(String)}
        onChange={(items) =>
          onChange({ ...value, monitorIds: items.length > 0 ? items.map(Number) : undefined })
        }
      />
      <OptionGroup
        id="silence-groups"
        scrollable
        title={t('alertCenter.silence.groups')}
        options={sourceOptions(groups, value.groupIds ?? [])}
        selected={(value.groupIds ?? []).map(String)}
        onChange={(items) =>
          onChange({ ...value, groupIds: items.length > 0 ? items.map(Number) : undefined })
        }
      />
    </>
  );
}

function EventFields({ value, onChange }: Pick<SelectorProps, 'value' | 'onChange'>) {
  const events = [
    { value: 'down', label: t('alertCenter.event.down') },
    { value: 'up', label: t('alertCenter.event.up') },
    { value: 'reported', label: t('alertCenter.event.reported') },
    { value: 'reported-resolved', label: t('alertCenter.event.reported-resolved') },
    { value: 'agent-down', label: t('alertCenter.silence.agentDown') },
    { value: 'agent-up', label: t('alertCenter.silence.agentUp') },
    { value: 'measurement-down', label: t('alertCenter.event.measurement-down') },
    { value: 'measurement-up', label: t('alertCenter.event.measurement-up') },
  ];
  const knownEvents = new Set(events.map((event) => event.value));
  for (const event of value.eventTypes ?? [])
    if (!knownEvents.has(event)) events.push({ value: event, label: alertEventLabel(event) });
  const severities = (['info', 'warning', 'critical'] as const).map((severity) => ({
    value: severity,
    label: t(`alertCenter.severity.${severity}`),
  }));
  return (
    <>
      <OptionGroup
        id="silence-events"
        title={t('alertCenter.silence.events')}
        options={events}
        selected={value.eventTypes ?? []}
        onChange={(items) =>
          onChange({ ...value, eventTypes: items.length > 0 ? items : undefined })
        }
      />
      <OptionGroup
        id="silence-severities"
        title={t('alertCenter.silence.severities')}
        options={severities}
        selected={value.severities ?? []}
        onChange={(items) =>
          onChange({
            ...value,
            severities:
              items.length > 0 ? (items as NonNullable<Selector['severities']>) : undefined,
          })
        }
      />
    </>
  );
}

export function SelectorFields({ value, onChange, monitors, groups }: SelectorProps) {
  return (
    <div className="flex flex-col gap-5">
      <p className="text-sm text-muted-foreground">{t('alertCenter.silence.selectorHint')}</p>
      <p className="text-sm text-muted-foreground">{t('alertCenter.silence.selectionLimit')}</p>
      <SourceFields value={value} onChange={onChange} monitors={monitors} groups={groups} />
      <EventFields value={value} onChange={onChange} />
    </div>
  );
}
