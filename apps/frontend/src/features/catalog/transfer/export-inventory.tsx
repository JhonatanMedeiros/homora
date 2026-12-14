import { inventoryTransferRoutes } from '@homora/contracts';
import { CheckboxLabel } from '@/components/checkbox-label';
import { useApiQuery } from '@/lib/server-state';
import { t } from '@/i18n';

/** What a file with the inventory would hold, read only once someone asks to include it. */
function InventorySize() {
  const data = useApiQuery(inventoryTransferRoutes.summary).data;
  if (!data) return null;
  return (
    <p role="status" className="pl-6 text-sm">
      {t(data.characters > data.limit ? 'transfer.inventory.tooLarge' : 'transfer.inventory.size', {
        assets: data.assets,
        diagrams: data.diagrams,
      })}
    </p>
  );
}

export function ExportInventory({
  checked,
  onChange,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <div className="flex flex-col items-start">
      <CheckboxLabel id="export-inventory" checked={checked} onChange={onChange}>
        {t('transfer.inventory.include')}
      </CheckboxLabel>
      <p className="pl-6 text-sm text-muted-foreground">{t('transfer.inventory.includeHint')}</p>
      {checked ? <InventorySize /> : null}
    </div>
  );
}
