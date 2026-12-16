import { inventoryRackRoutes } from '@homora/contracts';
import { useApiQuery } from '@/lib/server-state';
import { t } from '@/i18n/index';
import { FormDialog } from '../form-dialog';
import { parseUnit, place } from './placement';
import { useChoices } from '../use-choices';

type Props = {
  trigger: string;
  triggerLabel?: string;
  title: string;
  /** Preset when the dialog was opened from a record or a unit. */
  assetUid?: string;
  rackUid?: string;
  startU?: number;
  heightU?: number;
};

const unit = (name: string, label: string) => ({
  name,
  label,
  required: true,
  inputMode: 'numeric' as const,
});

/** Where an item goes, typed as numbers. */
export function PlaceDialog(props: Props) {
  const racks = useApiQuery(inventoryRackRoutes.list).data?.racks ?? [];
  const equipment = useChoices().filter((item) => item.kind === 'equipment');
  return (
    <FormDialog
      trigger={props.trigger}
      triggerLabel={props.triggerLabel}
      title={props.title}
      success={t('inventory.saved')}
      fields={[
        ...(props.assetUid
          ? []
          : [
              {
                name: 'asset',
                label: t('inventory.racks.item'),
                type: 'select' as const,
                required: true,
                options: equipment.map((item) => ({ value: item.uid, label: item.name })),
              },
            ]),
        {
          name: 'rack',
          label: t('inventory.racks.rack'),
          type: 'select',
          required: true,
          options: racks.map((rack) => ({ value: rack.uid, label: rack.name })),
        },
        unit('startU', t('inventory.racks.startU')),
        unit('heightU', t('inventory.racks.heightUnits')),
      ]}
      initial={{
        rack: props.rackUid ?? '',
        startU: String(props.startU ?? 1),
        heightU: String(props.heightU ?? 1),
      }}
      submit={async (values) =>
        place(props.assetUid ?? values.asset!, {
          rackUid: values.rack!,
          startU: parseUnit(values.startU),
          heightU: parseUnit(values.heightU),
        })
      }
    />
  );
}
