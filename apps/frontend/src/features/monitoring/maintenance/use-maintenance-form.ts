import { toast } from 'sonner';
import { useState, type FormEvent } from 'react';
import { maintenance } from '@homora/contracts';
import { t } from '@/i18n/index';
import { api, explained } from '@/lib/api-client';
import { fromLocalInput, toLocalInput, validWindow } from './maintenance-view';

/** The window and note being scheduled, and the request that schedules them. */
export function useMaintenanceForm({
  serviceId,
  onScheduled,
  onOpenChange,
}: {
  serviceId: number;
  onScheduled: () => void;
  onOpenChange: (open: boolean) => void;
}) {
  // Starts at the next quarter hour and lasts an hour: the common case needs no typing.
  const [initial] = useState(() => Math.ceil(Date.now() / 900_000) * 900_000);
  const [start, setStart] = useState(() => toLocalInput(initial));
  const [end, setEnd] = useState(() => toLocalInput(initial + 3_600_000));
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const startsAt = fromLocalInput(start);
    const endsAt = fromLocalInput(end);
    if (!validWindow(startsAt, endsAt)) {
      setError(t('maint.invalid'));
      return;
    }
    setSaving(true);
    setError('');
    try {
      await explained(
        api.request(maintenance.create, {
          params: { id: serviceId },
          body: { startsAt, endsAt, note: note.trim() },
        }),
        t('maint.error'),
      );
      toast.success(t('maint.scheduled'));
      onScheduled();
      onOpenChange(false);
    } catch (failure) {
      const message = failure instanceof Error ? failure.message : t('maint.error');
      setError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  }

  return {
    start,
    setStart,
    end,
    setEnd,
    note,
    setNote,
    error,
    saving,
    submit,
    startsAt: fromLocalInput(start),
    endsAt: fromLocalInput(end),
  };
}
