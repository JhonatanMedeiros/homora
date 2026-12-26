import { useState } from 'react';
import type { DeviceSighting, NetworkDeviceDetail } from '@homora/contracts';
import { t } from '@/i18n';
import { FormFooter } from '../form-footer';
import { useInventoryAction } from '../use-inventory';
import { initialDraft, invalidMac, type DeviceDraft } from './device-draft';
import { ProfileFields } from './device-fields';
import { RecordOfDevice } from './record-of-device';
import { saveDevice } from './save-device';
import { StartFrom } from './start-from';
import { useDefaultCategory } from './use-default-category';

export type DeviceTarget = {
  /** Editing this device; otherwise registering one. */
  device?: NetworkDeviceDetail;
  /** A reading that becomes the new device, linked once it exists. */
  sighting?: DeviceSighting;
  onSaved?: (uid: string) => void;
};

type Props = DeviceTarget & { onDone: () => void };

export function DeviceForm({ device, sighting, onSaved, onDone }: Props) {
  const [draft, setDraft] = useState(() => initialDraft(device, sighting));
  const [from, setFrom] = useState('');
  const fallback = useDefaultCategory();
  const categoryUid = draft.categoryUid || fallback;
  const set = <K extends keyof DeviceDraft>(key: K, value: DeviceDraft[K]) =>
    setDraft((current) => ({ ...current, [key]: value }));
  const save = useInventoryAction(
    () => saveDevice({ ...draft, categoryUid }, { device, from, sightingId: sighting?.id }),
    {
      success: t('netdev.saved'),
      onSuccess: (saved: { uid: string }) => {
        onDone();
        onSaved?.(saved.uid);
      },
    },
  );
  // Adopted equipment keeps its own name, category and notes.
  const adopting = from !== '';
  const incomplete = !adopting && (!draft.name.trim() || (!device && !categoryUid));

  return (
    <form
      aria-label={device ? t('netdev.edit') : t('netdev.add')}
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        save.mutate(undefined);
      }}
    >
      {device ? null : <StartFrom value={from} onChange={setFrom} />}
      {adopting ? null : (
        <RecordOfDevice
          draft={{ ...draft, categoryUid }}
          set={set}
          withCategory={device === undefined}
        />
      )}
      <ProfileFields draft={draft} set={set} uid={device?.uid ?? from} host={device?.host} />
      <FormFooter
        error={save.error}
        pending={save.isPending}
        disabled={incomplete || invalidMac(draft) !== null}
        label={t('inventory.save')}
        onCancel={onDone}
      />
    </form>
  );
}
