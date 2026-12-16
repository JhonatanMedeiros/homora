import type { InventorySubnet } from '@homora/contracts';
import { t } from '@/i18n/index';

export function subnetUsage(subnet: InventorySubnet) {
  const usage = t('inventory.ipam.usage', { recorded: subnet.recorded, usable: subnet.usable });
  return subnet.percent === null ? usage : `${usage} (${subnet.percent}%)`;
}
