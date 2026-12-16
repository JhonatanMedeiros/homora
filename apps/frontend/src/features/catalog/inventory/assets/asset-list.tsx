import { Link } from 'react-router';
import type { AssetSummary } from '@homora/contracts';
import { t } from '@/i18n/index';
import { categoryName } from '../labels';
import { assetPath } from '../paths';
import { whereabouts } from '../where';
import { AssetBadges } from './asset-badges';
import { AvailabilityLine } from '../availability';
import { useAvailability } from '../use-availability';

export function AssetList({ items }: { items: readonly AssetSummary[] }) {
  const availability = useAvailability();
  return (
    <ul aria-label={t('inventory.view.items')} className="flex flex-col gap-2">
      {items.map((item) => (
        <li key={item.uid} className="relative rounded-xl border bg-card p-3 hover:bg-muted/50">
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to={assetPath(item.uid)}
              className="min-w-0 font-medium break-words after:absolute after:inset-0"
            >
              {item.name}
            </Link>
            <AssetBadges item={item} />
          </div>
          <p className="text-sm break-words text-muted-foreground">
            {[
              categoryName(item.category),
              [item.manufacturer, item.model].filter(Boolean).join(' '),
              item.assetTag,
              whereabouts(item),
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
          <AvailabilityLine item={availability.get(item.uid)} />
        </li>
      ))}
    </ul>
  );
}
