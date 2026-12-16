import { Button } from '@homora/ui/button';
import { inventoryMonitorRoutes, type DiagramNode } from '@homora/contracts';
import { FormSelect, FormSelectOption } from '@/components/form-select';
import { useApiQuery } from '@/lib/server-state';
import { t } from '@/i18n/index';
import { newElementId } from './diagram-model';
import { useChoices } from '../use-choices';

type NewNode = Pick<DiagramNode, 'kind'> & Partial<DiagramNode>;

const nodeOf = (more: NewNode): DiagramNode => ({
  id: newElementId(),
  assetUid: null,
  monitorId: null,
  label: '',
  x: 0,
  y: 0,
  width: more.kind === 'group' ? 320 : 180,
  height: more.kind === 'group' ? 200 : 72,
  reference: more.kind === 'asset' || more.kind === 'service' ? 'present' : null,
  observed: null,
  ...more,
});

/** Puts equipment, a service, a note or a group on the drawing. */
export function DiagramAdd({ onAdd }: { onAdd: (node: DiagramNode) => void }) {
  const equipment = useChoices().filter((asset) => asset.kind === 'equipment');
  const monitors = useApiQuery(inventoryMonitorRoutes.choices).data?.monitors ?? [];
  return (
    <div className="flex flex-wrap items-center gap-2">
      <FormSelect
        aria-label={t('inventory.diagrams.addEquipment')}
        className="sm:w-56"
        value=""
        onChange={({ target }) => {
          const asset = equipment.find((held) => held.uid === target.value);
          if (asset) onAdd(nodeOf({ kind: 'asset', assetUid: asset.uid, label: asset.name }));
        }}
      >
        <FormSelectOption value="">{t('inventory.diagrams.addEquipment')}</FormSelectOption>
        {equipment.map((asset) => (
          <FormSelectOption key={asset.uid} value={asset.uid}>
            {asset.name}
          </FormSelectOption>
        ))}
      </FormSelect>
      <FormSelect
        aria-label={t('inventory.diagrams.addService')}
        className="sm:w-56"
        value=""
        onChange={({ target }) => {
          const found = monitors.find((held) => String(held.id) === target.value);
          if (found) onAdd(nodeOf({ kind: 'service', monitorId: found.id, label: found.name }));
        }}
      >
        <FormSelectOption value="">{t('inventory.diagrams.addService')}</FormSelectOption>
        {monitors.map((monitor) => (
          <FormSelectOption key={monitor.id} value={String(monitor.id)}>
            {monitor.name}
          </FormSelectOption>
        ))}
      </FormSelect>
      <Button type="button" variant="outline" onClick={() => onAdd(nodeOf({ kind: 'text' }))}>
        {t('inventory.diagrams.addText')}
      </Button>
      <Button type="button" variant="outline" onClick={() => onAdd(nodeOf({ kind: 'group' }))}>
        {t('inventory.diagrams.addGroup')}
      </Button>
    </div>
  );
}
