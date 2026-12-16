import { Card, CardContent } from '@homora/ui/card';
import { Link } from 'react-router';
import { inventoryAssetRoutes, type InventoryOverview } from '@homora/contracts';
import { SummaryStrip } from '@/components/summary-strip';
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
  {
    key: 'expiredWarranties',
    label: 'inventory.overview.expired',
    filter: 'warranty=expired',
    urgent: true,
  },
  {
    key: 'expiringWarranties',
    label: 'inventory.overview.expiring',
    filter: 'warranty=expiring',
    urgent: false,
  },
  {
    key: 'overdueReviews',
    label: 'inventory.overview.overdue',
    filter: 'maintenance=overdue',
    urgent: true,
  },
  {
    key: 'dueReviews',
    label: 'inventory.overview.due',
    filter: 'maintenance=due',
    urgent: false,
  },
] as const;

function Attention({ data }: { data: InventoryOverview }) {
  const shown = LISTS.filter((list) => data[list.key].count > 0);
  if (shown.length === 0) return null;
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {shown.map((list) => (
        <Card
          key={list.key}
          className={list.urgent ? 'border-destructive/40' : 'border-warning/40'}
        >
          <CardContent className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <Link
                to={`${inventoryPath}?${list.filter}`}
                className={`font-medium underline-offset-4 hover:underline ${TOUCH_LINK}`}
              >
                {t(list.label)}
              </Link>
              <span
                className={
                  list.urgent
                    ? 'rounded bg-destructive/10 px-1.5 py-0.5 font-mono text-xs font-medium text-destructive tabular-nums'
                    : 'rounded bg-warning/10 px-1.5 py-0.5 font-mono text-xs font-medium text-warning tabular-nums'
                }
              >
                {data[list.key].count}
              </span>
            </div>
            <ul className="flex flex-col gap-1 text-sm">
              {data[list.key].items.map((item) => (
                <li
                  key={item.uid}
                  className="flex flex-wrap items-baseline justify-between gap-x-3"
                >
                  <Link
                    to={assetPath(item.uid)}
                    className={`underline-offset-4 hover:underline ${TOUCH_LINK}`}
                  >
                    {item.name}
                  </Link>
                  <span className="font-mono text-xs text-muted-foreground tabular-nums">
                    {formatDay(item.date)}
                  </span>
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
      {(data) => {
        const total = data.equipment + data.components + data.spares + data.archived;
        const hasAttention = LISTS.some((list) => data[list.key].count > 0);
        if (total === 0 && !hasAttention) return null;
        return (
          <div className="flex flex-col gap-3">
            <SummaryStrip
              items={COUNTS.map((count) => ({
                label: t(count.label),
                value: (
                  <Link
                    to={`${inventoryPath}?${count.filter}`}
                    className="underline-offset-4 hover:underline"
                  >
                    {data[count.key]}
                  </Link>
                ),
                tone: data[count.key] === 0 ? 'muted' : 'default',
              }))}
            />
            <Attention data={data} />
          </div>
        );
      }}
    </Loaded>
  );
}
