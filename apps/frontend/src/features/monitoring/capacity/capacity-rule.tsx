import type { ReactNode } from 'react';
import { Button } from '@homora/ui/button';
import { FieldError } from '@homora/ui/field';
import { Input } from '@homora/ui/input';
import { t, type MessageKey } from '@/i18n/index';
import { presets, type LimitField, type RuleValues } from './capacity-rule-values';
import { usageOf, type Series } from './capacity-state';
import { CapacityZones } from './capacity-zones';
import { useRuleEditor, type RuleState } from './use-rule-editor';

type FieldProps = { id: string; name: keyof RuleValues; state: RuleState };
const labels: Record<keyof RuleValues, MessageKey> = {
  attention: 'capacitySettings.attention',
  critical: 'capacitySettings.critical',
  attentionRecovery: 'capacitySettings.attentionRecovery',
  criticalRecovery: 'capacitySettings.criticalRecovery',
  enter: 'capacitySettings.enter',
  recover: 'capacitySettings.recover',
};
const problemOf = (state: RuleState, name: keyof RuleValues) => state.problems[name as LimitField];

/** One line of the rule: what it does, then the number, with the full name for screen readers. */
function RuleRow({ id, name, state, text, unit }: FieldProps & { text: string; unit: string }) {
  const problem = problemOf(state, name);
  const duration = name === 'enter' || name === 'recover';
  return (
    <div className="flex flex-col gap-1">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span aria-hidden="true">{text}</span>
        <span className="flex items-center gap-2">
          <Input
            id={`${id}-${name}`}
            aria-label={t(labels[name])}
            className="w-20 text-right font-mono pointer-coarse:min-h-11"
            type="number"
            min="0"
            max={duration ? '1440' : '100'}
            step="1"
            required
            aria-invalid={problem !== undefined}
            aria-describedby={problem ? `${id}-${name}-error` : undefined}
            value={state.values[name]}
            onChange={(event) => state.change({ [name]: event.target.value })}
          />
          <span aria-hidden="true">{unit}</span>
        </span>
      </div>
      {problem && <FieldError id={`${id}-${name}-error`}>{t(problem)}</FieldError>}
    </div>
  );
}

function RuleGroup({
  title,
  tone,
  children,
}: {
  title: string;
  tone: string;
  children: ReactNode;
}) {
  return (
    <fieldset className={`m-0 min-w-0 border-0 border-l-4 py-0 pr-0 pl-3 ${tone}`}>
      <legend className="float-left mb-2 w-full text-sm font-semibold">{title}</legend>
      <div className="clear-both flex flex-col gap-2">{children}</div>
    </fieldset>
  );
}

function RuleFields({ id, state }: { id: string; state: RuleState }) {
  const row = (name: keyof RuleValues, text: MessageKey, unit: MessageKey) => (
    <RuleRow id={id} name={name} state={state} text={t(text)} unit={t(unit)} />
  );
  return (
    <>
      <RuleGroup title={t('capacity.attention')} tone="border-warning">
        {row('attention', 'capacitySettings.alertAbove', 'capacitySettings.percentUnit')}
        {row('attentionRecovery', 'capacitySettings.backToNormal', 'capacitySettings.orLess')}
      </RuleGroup>
      <RuleGroup title={t('capacity.critical')} tone="border-destructive">
        {row('critical', 'capacitySettings.alertAbove', 'capacitySettings.percentUnit')}
        {row('criticalRecovery', 'capacitySettings.leaveCritical', 'capacitySettings.orLess')}
      </RuleGroup>
      <RuleGroup title={t('capacitySettings.timing')} tone="border-border">
        {row('enter', 'capacitySettings.openAfter', 'capacitySettings.minutesAbove')}
        {row('recover', 'capacitySettings.closeAfter', 'capacitySettings.minutesRecovering')}
      </RuleGroup>
    </>
  );
}

function RuleActions({ item, state }: { item: Series; state: RuleState }) {
  return (
    <div className="flex flex-col gap-2">
      {(state.outcome === 'save-failed' || state.outcome === 'disable-failed') && (
        <FieldError>
          {t(
            state.outcome === 'save-failed'
              ? 'capacitySettings.ruleSaveError'
              : 'capacitySettings.ruleDisableError',
          )}
        </FieldError>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" disabled={state.busy || state.invalid}>
          {t('capacitySettings.saveRule')}
        </Button>
        {item.ruleEnabled && (
          <Button type="button" variant="ghost" disabled={state.busy} onClick={state.disable}>
            {t('capacitySettings.disableRule')}
          </Button>
        )}
        <span role="status" className="text-sm text-success">
          {state.outcome === 'saved' && t('capacitySettings.ruleSaved')}
        </span>
      </div>
    </div>
  );
}

export function RuleEditor({ item }: { item: Series }) {
  const state = useRuleEditor(item);
  return (
    <form
      aria-labelledby={`${item.id}-rule`}
      onSubmit={state.save}
      className="flex min-w-0 flex-col gap-4 rounded-lg border bg-card p-4"
    >
      <div>
        <h2 id={`${item.id}-rule`} className="text-base font-semibold">
          {t('capacitySettings.rule')}
        </h2>
        <p className="text-sm text-muted-foreground">
          {t(item.ruleEnabled ? 'capacitySettings.ruleHint' : 'capacitySettings.ruleOff')}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm text-muted-foreground">{t('capacitySettings.presets')}</span>
        {presets.map((preset) => (
          <Button
            key={preset.label}
            type="button"
            variant="outline"
            size="sm"
            className="pointer-coarse:min-h-11"
            onClick={() => state.change(preset.values)}
          >
            {t(preset.label)}
          </Button>
        ))}
      </div>
      <CapacityZones
        attention={Number(state.values.attention)}
        critical={Number(state.values.critical)}
        usage={usageOf(item)}
      />
      <RuleFields id={item.id} state={state} />
      <RuleActions item={item} state={state} />
    </form>
  );
}
