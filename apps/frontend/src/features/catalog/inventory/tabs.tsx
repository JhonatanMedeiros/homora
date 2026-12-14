import { NavLink } from 'react-router';
import { buttonVariants } from '@homora/ui/button';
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
  return (
    <nav aria-label={t('inventory.views')} className="flex flex-wrap gap-2">
      {VIEWS.map((view) => (
        <NavLink
          key={view.to}
          to={view.to}
          end
          className={({ isActive }) =>
            buttonVariants({ variant: isActive ? 'secondary' : 'ghost', size: 'sm' })
          }
        >
          {t(view.label)}
        </NavLink>
      ))}
    </nav>
  );
}
