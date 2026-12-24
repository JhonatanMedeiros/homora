import { useState, type FormEvent } from 'react';
import { capacity } from '@homora/contracts';
import { api } from '@/lib/api-client';
import { invalidate } from '@/lib/server-state';
import { limitProblems, policyOf, valuesOf, type RuleValues } from './capacity-rule-values';
import type { Series } from './capacity-state';

type Outcome = 'saved' | 'save-failed' | 'disable-failed' | null;

export function useRuleEditor(item: Series) {
  const [values, setValues] = useState(() => valuesOf(item));
  const [busy, setBusy] = useState(false);
  const [outcome, setOutcome] = useState<Outcome>(null);
  const problems = limitProblems(values, item.intervalMs);
  const invalid = Object.keys(problems).length > 0;
  function change(next: Partial<RuleValues>) {
    setValues((current) => ({ ...current, ...next }));
    setOutcome(null);
  }
  async function run(request: () => Promise<unknown>, done: Outcome, failed: Outcome) {
    setOutcome(null);
    setBusy(true);
    try {
      await request();
      await invalidate(capacity.list);
      setOutcome(done);
    } catch {
      setOutcome(failed);
    } finally {
      setBusy(false);
    }
  }
  const save = (event: FormEvent) => {
    event.preventDefault();
    if (invalid) return;
    const body = policyOf(values, item.intervalMs);
    void run(
      () => api.request(capacity.configure, { params: { id: item.id }, body }),
      'saved',
      'save-failed',
    );
  };
  const disable = () =>
    void run(
      () => api.request(capacity.disableRule, { params: { id: item.id } }),
      null,
      'disable-failed',
    );
  return { values, change, busy, outcome, problems, invalid, save, disable };
}
export type RuleState = ReturnType<typeof useRuleEditor>;
