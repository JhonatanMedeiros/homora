import { useState } from 'react';
import { LoaderCircle } from 'lucide-react';
import {
  alertRouting,
  type AlertRoutingRule,
  type NotificationChannel,
  type ResponseOf,
} from '@homora/contracts';
import { Button } from '@homora/ui/button';
import { Field, FieldGroup, FieldLabel } from '@homora/ui/field';
import { FormSelect, FormSelectOption } from '@/components/form-select';
import { t, type MessageKey } from '@/i18n';
import { api } from '@/lib/api-client';
import { useApiMutation } from '@/lib/server-state';
import type { SelectorOption } from './rule-editor/index';
import { RuleDecisionTable, type SimulationScenario } from './rule-decision-table';

type Scenario = SimulationScenario;
type ScenarioProps = { value: Scenario; onChange: (value: Scenario) => void };

function ReferenceSelect({
  id,
  label,
  value,
  options,
  onChange,
}: {
  id: string;
  label: MessageKey;
  value: number | null;
  options: SelectorOption[];
  onChange: (value: number | null) => void;
}) {
  return (
    <Field>
      <FieldLabel htmlFor={id}>{t(label)}</FieldLabel>
      <FormSelect
        id={id}
        value={value ?? ''}
        onChange={(event) => onChange(event.target.value ? Number(event.target.value) : null)}
      >
        <FormSelectOption value="">{t('alertRules.simAny')}</FormSelectOption>
        {options.map((item) => (
          <FormSelectOption key={item.id} value={item.id}>
            {item.name}
          </FormSelectOption>
        ))}
      </FormSelect>
    </Field>
  );
}
function EventSelect({ value, onChange }: ScenarioProps) {
  return (
    <Field>
      <FieldLabel htmlFor="sim-event">{t('alertRules.simEvent')}</FieldLabel>
      <FormSelect
        id="sim-event"
        value={value.eventType}
        onChange={(event) => onChange({ ...value, eventType: event.target.value })}
      >
        <FormSelectOption value="down">{t('alertCenter.event.down')}</FormSelectOption>
        <FormSelectOption value="up">{t('alertCenter.event.up')}</FormSelectOption>
        <FormSelectOption value="reported">{t('alertCenter.event.reported')}</FormSelectOption>
        <FormSelectOption value="reported-resolved">
          {t('alertCenter.event.reported-resolved')}
        </FormSelectOption>
        <FormSelectOption value="agent-down">{t('alertCenter.silence.agentDown')}</FormSelectOption>
        <FormSelectOption value="agent-up">{t('alertCenter.silence.agentUp')}</FormSelectOption>
        <FormSelectOption value="measurement-down">
          {t('alertCenter.event.measurement-down')}
        </FormSelectOption>
        <FormSelectOption value="measurement-up">
          {t('alertCenter.event.measurement-up')}
        </FormSelectOption>
      </FormSelect>
    </Field>
  );
}
function SeveritySelect({ value, onChange }: ScenarioProps) {
  return (
    <Field>
      <FieldLabel htmlFor="sim-severity">{t('alertRules.simSeverity')}</FieldLabel>
      <FormSelect
        id="sim-severity"
        value={value.severity}
        onChange={(event) => {
          if (
            event.target.value === 'info' ||
            event.target.value === 'warning' ||
            event.target.value === 'critical'
          )
            onChange({ ...value, severity: event.target.value });
        }}
      >
        <FormSelectOption value="info">{t('alertCenter.severity.info')}</FormSelectOption>
        <FormSelectOption value="warning">{t('alertCenter.severity.warning')}</FormSelectOption>
        <FormSelectOption value="critical">{t('alertCenter.severity.critical')}</FormSelectOption>
      </FormSelect>
    </Field>
  );
}
function SimulationInputs({
  value,
  onChange,
  monitors,
  groups,
}: ScenarioProps & { monitors: SelectorOption[]; groups: SelectorOption[] }) {
  return (
    <FieldGroup>
      <ReferenceSelect
        id="sim-monitor"
        label="alertRules.simMonitor"
        value={value.monitorId}
        options={monitors}
        onChange={(monitorId) => onChange({ ...value, monitorId })}
      />
      <ReferenceSelect
        id="sim-group"
        label="alertRules.simGroup"
        value={value.groupId}
        options={groups}
        onChange={(groupId) => onChange({ ...value, groupId })}
      />
      <EventSelect value={value} onChange={onChange} />
      <SeveritySelect value={value} onChange={onChange} />
    </FieldGroup>
  );
}
function SimulationResult({
  result,
  channels,
  rules,
  scenario,
  monitors,
  groups,
}: {
  result: ResponseOf<typeof alertRouting.simulate>;
  channels: NotificationChannel[];
  rules: AlertRoutingRule[];
  scenario: Scenario;
  monitors: SelectorOption[];
  groups: SelectorOption[];
}) {
  const channelNames = result.channelIds
    .map((id) => channels.find((channel) => channel.id === id)?.name ?? `#${id}`)
    .join(', ');
  return (
    <div role="status" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
        <p className="font-medium">
          {t('alertRules.simResult', {
            rule:
              result.ruleId === null
                ? t('alertCenter.defaultRule')
                : t('alertCenter.rule', { id: result.ruleId }),
          })}
        </p>
        <p className="text-muted-foreground">
          {result.discarded
            ? t('alertRules.simDiscarded')
            : t('alertRules.simChannels', { channels: channelNames || t('alertRules.simNone') })}
        </p>
      </div>
      <RuleDecisionTable
        rules={rules}
        scenario={scenario}
        result={result}
        monitors={monitors}
        groups={groups}
        channels={channels}
      />
    </div>
  );
}
type SimulationProps = {
  rules?: AlertRoutingRule[];
  monitors: SelectorOption[];
  groups: SelectorOption[];
  channels: NotificationChannel[];
};
const NO_RULES: AlertRoutingRule[] = [];
export function RuleSimulation({ rules = NO_RULES, monitors, groups, channels }: SimulationProps) {
  const [scenario, setScenario] = useState<Scenario>({
    monitorId: null,
    groupId: null,
    eventType: 'down',
    severity: 'critical',
  });
  const simulation = useApiMutation((body: Scenario) =>
    api.request(alertRouting.simulate, { body }),
  );
  return (
    <section
      aria-labelledby="rule-simulation-title"
      className="flex flex-col gap-4 rounded-lg border bg-card p-4"
    >
      <h3 id="rule-simulation-title" className="font-semibold">
        {t('alertRules.simulate')}
      </h3>
      <p className="text-sm text-muted-foreground">{t('alertRules.simHint')}</p>
      <fieldset disabled={simulation.isPending}>
        <SimulationInputs
          value={scenario}
          monitors={monitors}
          groups={groups}
          onChange={(value) => {
            setScenario(value);
            simulation.reset();
          }}
        />
      </fieldset>
      <div>
        <Button
          variant="outline"
          disabled={simulation.isPending}
          onClick={() => simulation.mutate(scenario)}
        >
          {simulation.isPending && (
            <LoaderCircle className="animate-spin" data-icon="inline-start" />
          )}
          {t('alertRules.simulate')}
        </Button>
      </div>
      {simulation.isError && <p role="alert">{t('alertRules.simError')}</p>}
      {simulation.data && (
        <SimulationResult
          result={simulation.data}
          channels={channels}
          rules={rules}
          scenario={scenario}
          monitors={monitors}
          groups={groups}
        />
      )}
    </section>
  );
}
