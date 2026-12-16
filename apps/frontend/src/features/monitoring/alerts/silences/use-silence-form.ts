import { useState, type FormEvent } from 'react';
import { alertControls, alertSilenceInputSchema, type AlertRoutingRule } from '@homora/contracts';
import { api } from '@/lib/api-client';
import { useApiMutation } from '@/lib/server-state';

export type SilenceInput = {
  selector: AlertRoutingRule['selector'];
  reason: string;
  durationMs: number;
};
export function useSilenceForm() {
  const [selector, setSelector] = useState<AlertRoutingRule['selector']>({});
  const [reason, setReason] = useState('');
  const [minutes, setMinutes] = useState('60');
  const [input, setInput] = useState<SilenceInput | null>(null);
  const [invalid, setInvalid] = useState(false);
  const create = useApiMutation(
    (body: SilenceInput) => api.request(alertControls.silence, { body }),
    {
      invalidates: [alertControls.silences, alertControls.silenceHistory],
      onSuccess: () => {
        setInput(null);
        setReason('');
        setSelector({});
      },
    },
  );
  function submit(event: FormEvent) {
    event.preventDefault();
    const parsed = alertSilenceInputSchema.safeParse({
      selector,
      reason,
      durationMs: Number(minutes) * 60_000,
    });
    setInvalid(!parsed.success);
    if (parsed.success) {
      create.reset();
      setInput(parsed.data);
    }
  }
  return {
    selector,
    setSelector,
    reason,
    setReason,
    minutes,
    setMinutes,
    input,
    setInput,
    invalid,
    create,
    submit,
  };
}
