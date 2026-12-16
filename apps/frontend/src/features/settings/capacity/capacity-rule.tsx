import { useState, type FormEvent } from 'react';
import { capacity, type ResponseOf } from '@homora/contracts';
import { Button } from '@homora/ui/button';
import { Input } from '@homora/ui/input';
import { Field, FieldGroup, FieldLabel } from '@homora/ui/field';
import { api } from '@/lib/api-client';
import { invalidate } from '@/lib/server-state';
import { t } from '@/i18n/index';

type Series = ResponseOf<typeof capacity.list>['series'][number];
const fields = [
  ['attention', 'capacitySettings.attention'],
  ['critical', 'capacitySettings.critical'],
  ['attentionRecovery', 'capacitySettings.attentionRecovery'],
  ['criticalRecovery', 'capacitySettings.criticalRecovery'],
  ['enter', 'capacitySettings.enter'],
  ['recover', 'capacitySettings.recover'],
] as const;
function useRuleEditor(item: Series, onError: () => void) {
  const original = item.policy;
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState({
    attention: String(original?.attention ?? 80),
    critical: String(original?.critical ?? 90),
    attentionRecovery: String(original?.attentionRecovery ?? 75),
    criticalRecovery: String(original?.criticalRecovery ?? 85),
    enter: String((original?.enterMs ?? 600_000) / 60_000),
    recover: String((original?.recoverMs ?? 600_000) / 60_000),
  });
  const [busy, setBusy] = useState(false);
  async function save(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      await api.request(capacity.configure, {
        params: { id: item.id },
        body: {
          attention: Number(values.attention),
          critical: Number(values.critical),
          attentionRecovery: Number(values.attentionRecovery),
          criticalRecovery: Number(values.criticalRecovery),
          enterMs: Number(values.enter) * 60_000,
          recoverMs: Number(values.recover) * 60_000,
          intervalMs: item.intervalMs,
        },
      });
      await invalidate(capacity.list);
      setOpen(false);
    } catch {
      onError();
    } finally {
      setBusy(false);
    }
  }
  async function disable() {
    setBusy(true);
    try {
      await api.request(capacity.disableRule, { params: { id: item.id } });
      await invalidate(capacity.list);
      setOpen(false);
    } catch {
      onError();
    } finally {
      setBusy(false);
    }
  }
  return { open, setOpen, values, setValues, busy, save, disable };
}
type RuleState = ReturnType<typeof useRuleEditor>;
function RuleForm({ item, state }: { item: Series; state: RuleState }) {
  return (
    <form onSubmit={(event) => void state.save(event)} className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground">{t('capacitySettings.ruleHint')}</p>
      <FieldGroup className="grid gap-4 sm:grid-cols-2">
        {fields.map(([key, label]) => (
          <Field key={key}>
            <FieldLabel htmlFor={`${item.id}-${key}`}>{t(label)}</FieldLabel>
            <Input
              id={`${item.id}-${key}`}
              type="number"
              min="0"
              max={key === 'enter' || key === 'recover' ? '1440' : '100'}
              step="1"
              required
              value={state.values[key]}
              onChange={(event) =>
                state.setValues((current) => ({ ...current, [key]: event.target.value }))
              }
            />
          </Field>
        ))}
      </FieldGroup>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={state.busy}>
          {t('capacitySettings.saveRule')}
        </Button>
        {item.ruleEnabled && (
          <Button
            type="button"
            variant="outline"
            disabled={state.busy}
            onClick={() => void state.disable()}
          >
            {t('capacitySettings.disableRule')}
          </Button>
        )}
      </div>
    </form>
  );
}
export function RuleEditor({ item, onError }: { item: Series; onError: () => void }) {
  const state = useRuleEditor(item, onError);
  return (
    <div className="flex flex-col gap-3">
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => state.setOpen(!state.open)}
        aria-expanded={state.open}
      >
        {t('capacitySettings.rule')}
      </Button>
      {state.open && <RuleForm item={item} state={state} />}
    </div>
  );
}
