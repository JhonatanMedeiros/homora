import { Card, CardContent } from '@homora/ui/card';
import { Link } from 'react-router';
import { inventoryAssetRoutes, type InventoryOverview } from '@homora/contracts';
import { useApiQuery } from '@/lib/server-state';
import { t } from '@/i18n';
import { formatDay, localToday } from './labels';
import { assetPath, inventoryPath } from './paths';
import { Loaded } from './section';
import { TOUCH_LINK } from './link-class';

const COUNTS = [
  { key: 'equipment', label: 'inventory.overview.equipment', filter: 'kind=equipment' },
  { key: 'components', label: 'inventory.overview.components', filter: 'kind=component' },
  { key: 'spares', label: 'inventory.overview.spares', filter: 'installation=spare' },
  { key: 'archived', label: 'inventory.overview.archived', filter: 'archived=true' },
] as const;

const LISTS = [
  { key: 'expiredWarranties', label: 'inventory.overview.expired', filter: 'warranty=expired' },
  { key: 'expiringWarranties', label: 'inventory.overview.expiring', filter: 'warranty=expiring' },
  { key: 'overdueReviews', label: 'inventory.overview.overdue', filter: 'maintenance=overdue' },
  { key: 'dueReviews', label: 'inventory.overview.due', filter: 'maintenance=due' },
] as const;

function Attention({ data }: { data: InventoryOverview }) {
  const shown = LISTS.filter((list) => data[list.key].count > 0);
  if (shown.length === 0) return null;
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {shown.map((list) => (
        <Card key={list.key}>
          <CardContent className="flex flex-col gap-2">
            <Link
              to={`${inventoryPath}?${list.filter}`}
              className={`font-medium underline-offset-4 hover:underline ${TOUCH_LINK}`}
            >
              {t(list.label)} ({data[list.key].count})
            </Link>
            <ul className="flex flex-col gap-1 text-sm">
              {data[list.key].items.map((item) => (
                <li key={item.uid} className="flex flex-wrap justify-between gap-x-3">
                  <Link
                    to={assetPath(item.uid)}
                    className={`underline-offset-4 hover:underline ${TOUCH_LINK}`}
                  >
                    {item.name}
                  </Link>
                  <span className="text-muted-foreground">{formatDay(item.date)}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

export function Overview() {
  const overview = useApiQuery(inventoryAssetRoutes.overview, { query: { today: localToday() } });
  return (
    <Loaded query={overview} failure={t('inventory.overview.loadError')}>
      {(data) => (
        <div className="flex flex-col gap-3">
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {COUNTS.map((count) => (
              <li key={count.key}>
                <Card className="h-full py-0">
                  <Link
                    to={`${inventoryPath}?${count.filter}`}
                    className={`flex min-h-11 flex-col rounded-xl p-4 hover:bg-muted/50 ${TOUCH_LINK}`}
                  >
                    <span className="text-2xl">{data[count.key]}</span>
                    <span className="text-sm text-muted-foreground">{t(count.label)}</span>
                  </Link>
                </Card>
              </li>
            ))}
          </ul>
          <Attention data={data} />
        </div>
      )}
    </Loaded>
  );
}
