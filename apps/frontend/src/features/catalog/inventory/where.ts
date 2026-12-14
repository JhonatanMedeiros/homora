import type { AssetSummary } from '@homora/contracts';
import { t } from '@/i18n';

/** Where it physically is, in words. */
export function whereabouts(item: AssetSummary) {
  if (item.installedIn) return t('inventory.where.installed', { name: item.installedIn.name });
  if (item.rack) return t('inventory.where.rack', { name: item.rack.name, unit: item.rack.startU });
  return item.location?.name ?? '';
}
