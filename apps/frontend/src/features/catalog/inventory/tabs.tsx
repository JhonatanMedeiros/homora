import { useLocation } from 'react-router';
import { MaturityBadge } from '@/components/maturity-badge';
import { UnderlineTabs } from '@/components/underline-tabs';
import { t } from '@/i18n';
import {
  categoriesPath,
  diagramsPath,
  energyPath,
  inventoryPath,
  locationsPath,
  networkPath,
  racksPath,
  suggestionsPath,
} from './paths';

const VIEWS = [
  { to: inventoryPath, label: 'inventory.view.items' },
  { to: racksPath, label: 'inventory.view.racks' },
  { to: locationsPath, label: 'inventory.view.locations' },
  { to: networkPath, label: 'inventory.view.network' },
  { to: energyPath, label: 'inventory.view.energy' },
  { to: diagramsPath, label: 'inventory.view.diagrams' },
  { to: categoriesPath, label: 'inventory.view.categories' },
  { to: suggestionsPath, label: 'inventory.view.suggestions' },
] as const;

export function InventoryTabs() {
  const { pathname } = useLocation();
  const active = VIEWS.find((view) => view.to === pathname)?.to ?? inventoryPath;
  return (
    <UnderlineTabs
      label={t('inventory.views')}
      active={active}
      items={VIEWS.map((view) => ({
        id: view.to,
        label: t(view.label),
        to: view.to,
        badge: view.to === suggestionsPath ? <MaturityBadge maturity="experimental" /> : undefined,
      }))}
      className="-mt-2"
    />
  );
}
