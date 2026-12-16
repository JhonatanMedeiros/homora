import {
  inventoryAssetRoutes,
  inventoryLifecycle,
  type Asset,
  type Installation,
} from '@homora/contracts';
import { api } from '@/lib/api-client';
import { t } from '@/i18n/index';
import { FormDialog } from '../form-dialog';
import { localToday } from '../labels';
import type { FieldSpec, FieldValues } from '../record-fields';
import { useChoices } from '../use-choices';

const dateField = (): FieldSpec => ({
  name: 'on',
  label: t('inventory.parts.on'),
  type: 'date',
  required: true,
});
const textFields = (): FieldSpec[] => [
  { name: 'slot', label: t('inventory.parts.slot'), maxLength: 120 },
  { name: 'note', label: t('inventory.parts.note'), maxLength: 120 },
];

/** The part's version is read at the moment of the change; a later conflict is still refused. */
async function move(uid: string, hostUid: string | null, values: FieldValues, replaces?: string) {
  const { version } = await api.request(inventoryAssetRoutes.get, { params: { uid }, query: {} });
  await api.request(inventoryLifecycle.move, {
    params: { uid },
    body: {
      version,
      hostUid,
      on: values.on!,
      slot: values.slot ?? '',
      note: values.note ?? '',
      replacesUid: replaces,
    },
  });
}

/** Put a spare, or a part from another device, into this one. */
export function InstallPart({ host }: { host: Asset }) {
  const parts = useChoices().filter((item) => item.kind === 'component' && item.uid !== host.uid);
  return (
    <FormDialog
      trigger={t('inventory.parts.install')}
      title={t('inventory.parts.install')}
      description={t('inventory.parts.installHint')}
      success={t('inventory.saved')}
      fields={[
        {
          name: 'part',
          label: t('inventory.parts.part'),
          type: 'select',
          required: true,
          options: parts.map((item) => ({
            value: item.uid,
            label: item.installed ? t('inventory.parts.elsewhere', { name: item.name }) : item.name,
          })),
        },
        dateField(),
        ...textFields(),
      ]}
      initial={{ on: localToday() }}
      submit={(values) => move(values.part!, host.uid, values)}
    />
  );
}

export function RemovePart({ stay }: { stay: Installation }) {
  return (
    <FormDialog
      trigger={t('inventory.parts.remove')}
      triggerLabel={t('inventory.parts.removeNamed', { name: stay.component.name })}
      title={t('inventory.parts.removeNamed', { name: stay.component.name })}
      description={t('inventory.parts.removeHint')}
      success={t('inventory.saved')}
      fields={[dateField(), textFields()[1]!]}
      initial={{ on: localToday() }}
      submit={(values) => move(stay.component.uid!, null, values)}
    />
  );
}

/** Swap an installed part for a spare in the same slot, in one change. */
export function ReplacePart({ host, stay }: { host: Asset; stay: Installation }) {
  const spares = useChoices().filter((item) => item.kind === 'component' && !item.installed);
  return (
    <FormDialog
      trigger={t('inventory.parts.replace')}
      triggerLabel={t('inventory.parts.replaceNamed', { name: stay.component.name })}
      title={t('inventory.parts.replaceNamed', { name: stay.component.name })}
      description={t('inventory.parts.replaceHint')}
      success={t('inventory.saved')}
      fields={[
        {
          name: 'part',
          label: t('inventory.parts.spare'),
          type: 'select',
          required: true,
          options: spares.map((item) => ({ value: item.uid, label: item.name })),
        },
        dateField(),
        textFields()[1]!,
      ]}
      initial={{ on: localToday() }}
      submit={(values) => move(values.part!, host.uid, values, stay.component.uid!)}
    />
  );
}

/** The same operations seen from the part itself. */
export function MovePart({ part }: { part: Asset }) {
  const hosts = useChoices().filter((item) => item.uid !== part.uid);
  return (
    <FormDialog
      trigger={t('inventory.parts.move')}
      title={t('inventory.parts.move')}
      description={t('inventory.parts.moveHint')}
      success={t('inventory.saved')}
      fields={[
        {
          name: 'host',
          label: t('inventory.parts.host'),
          type: 'select',
          options: [
            { value: '', label: t('inventory.parts.spareStock') },
            ...hosts.map((item) => ({ value: item.uid, label: item.name })),
          ],
        },
        dateField(),
        ...textFields(),
      ]}
      initial={{ on: localToday(), host: part.installedIn?.uid ?? '' }}
      submit={(values) => move(part.uid, values.host || null, values)}
    />
  );
}
