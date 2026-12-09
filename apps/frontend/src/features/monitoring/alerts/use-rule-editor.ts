import { useState, type FormEvent } from 'react';
import { alertRouting, type AlertRoutingRule } from '@homora/contracts';
import { api, ApiError } from '@/lib/api-client';
import { useApiMutation } from '@/lib/server-state';
import { draftRule, parseRuleDraft } from './rule-draft';

type Input = Omit<AlertRoutingRule, 'id'>;
export function useRuleEditor(
  rule: AlertRoutingRule | null,
  nextPriority: number,
  onClose: () => void,
) {
  const [draft, setDraft] = useState(() => draftRule(rule, nextPriority));
  const [invalid, setInvalid] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState<Input | null>(null);
  const save = useApiMutation(
    (value: Input) =>
      rule === null
        ? api.request(alertRouting.create, { body: value })
        : api.request(alertRouting.update, {
            params: { id: rule.id },
            body: { value, expected: rule },
          }),
    { invalidates: [alertRouting.list], onSuccess: onClose },
  );
  function submit(event: FormEvent) {
    event.preventDefault();
    const parsed = parseRuleDraft(draft);
    setInvalid(!parsed.success);
    if (parsed.success) {
      save.reset();
      if (parsed.data.action.kind === 'discard') setConfirmDiscard(parsed.data);
      else save.mutate(parsed.data);
    }
  }
  const errorKey =
    save.error instanceof ApiError && save.error.code === 'alert-rule-conflict'
      ? 'alertRules.conflict'
      : 'alertRules.saveError';
  return {
    draft,
    setDraft,
    invalid,
    confirmDiscard,
    setConfirmDiscard,
    save,
    submit,
    errorKey,
  } as const;
}
