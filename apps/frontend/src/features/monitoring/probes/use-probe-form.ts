import { useState, type FormEvent } from 'react';
import type { CheckType } from '@homora/shared';
import { t } from '@/i18n';
import type { ProbeDraft, ProbeSave } from './probe-model';

export type ProbeFormValues = {
  name: string;
  address: string;
  checkType: CheckType;
  interval: string;
  expectedStatus: string;
  match: string;
  allowPrivate: boolean;
  isPublic: boolean;
  connectivityReference: boolean;
};

/** The values being edited for a probe, and saving them. */
export function useProbeForm(
  draft: ProbeDraft,
  onSave: (id: number | null, input: ProbeSave, isPublic: boolean) => Promise<void>,
) {
  const [values, setValues] = useState<ProbeFormValues>({
    name: draft.name,
    address: draft.address,
    checkType: draft.checkType ?? 'http',
    interval: draft.checkInterval ? String(draft.checkInterval) : '',
    expectedStatus: draft.expectedStatus ?? '',
    match: draft.checkMatch ?? '',
    allowPrivate: draft.allowPrivate === true,
    isPublic: draft.isPublic === true,
    connectivityReference: draft.connectivityReference === true,
  });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const change = (patch: Partial<ProbeFormValues>) =>
    setValues((current) => ({ ...current, ...patch }));

  async function submit(event: FormEvent) {
    event.preventDefault();
    const { name, address, checkType, interval, expectedStatus, match, allowPrivate } = values;
    const bodyCheck = checkType === 'keyword' || checkType === 'json';
    const usesStatus = checkType === 'http' || bodyCheck;
    setSaving(true);
    setError('');
    const input: ProbeSave = {
      name,
      address,
      checkType,
      checkInterval: interval.trim() ? Number(interval) : null,
      expectedStatus: usesStatus && expectedStatus.trim() ? expectedStatus.trim() : null,
      checkMatch: bodyCheck && match.trim() ? match.trim() : null,
      allowPrivate,
    };
    // An agent-fed probe cannot be a reference. Omitting the flag leaves the stored value.
    if (!draft.agent) input.connectivityReference = values.connectivityReference;
    try {
      await onSave(draft.id ?? null, input, values.isPublic);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : t('probes.saveFailed'));
      setSaving(false);
    }
  }

  return { values, change, error, saving, submit };
}
