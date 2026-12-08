import { useState, type FormEvent } from 'react';
import type { CheckType, ProbeInput } from '@homora/shared';
import { t } from '@/i18n';
import type { ProbeDraft } from './probe-model';

export type ProbeFormValues = {
  name: string;
  address: string;
  checkType: CheckType;
  interval: string;
  expectedStatus: string;
  match: string;
  allowPrivate: boolean;
  isPublic: boolean;
};

/** The values being edited for a probe, and saving them. */
export function useProbeForm(
  draft: ProbeDraft,
  onSave: (id: number | null, input: ProbeInput, isPublic: boolean) => Promise<void>,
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
    try {
      await onSave(
        draft.id ?? null,
        {
          name,
          address,
          checkType,
          checkInterval: interval.trim() ? Number(interval) : null,
          expectedStatus: usesStatus && expectedStatus.trim() ? expectedStatus.trim() : null,
          checkMatch: bodyCheck && match.trim() ? match.trim() : null,
          allowPrivate,
        },
        values.isPublic,
      );
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : t('probes.saveFailed'));
      setSaving(false);
    }
  }

  return { values, change, error, saving, submit };
}
