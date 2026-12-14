import { Card, CardContent, CardHeader, CardTitle } from '@homora/ui/card';
import { Link } from 'react-router';
import { inventoryAssetRoutes, inventoryMonitorRoutes } from '@homora/contracts';
import { useApiQuery } from '@/lib/server-state';
import { t } from '@/i18n';
import { assetPath } from './paths';
import { TOUCH_LINK } from './link-class';

/** On a service page: the equipment a person associated with it. Nothing when there is none. */
export function LinkedInventory({ serviceId }: { serviceId: number }) {
  const items = useApiQuery(inventoryAssetRoutes.list, { query: { monitorId: serviceId } }).data
    ?.items;
  if (!items?.length) return null;
  return (
    <section aria-label={t('inventory.linked.title')}>
      <Card>
        <CardHeader>
          <CardTitle role="heading" aria-level={2}>
            {t('inventory.linked.title')}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="flex flex-col gap-1">
            {items.map((item) => (
              <li key={item.uid}>
                <Link
                  className={`underline underline-offset-4 ${TOUCH_LINK}`}
                  to={assetPath(item.uid)}
                >
                  {item.name}
                </Link>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </section>
  );
}

/** Under a probe, which has no page of its own: the equipment associated with it. */
export function MonitorEquipment({ monitorId }: { monitorId: number }) {
  // One read for the whole list: every row shares it.
  const items = useApiQuery(inventoryMonitorRoutes.equipment).data?.items.filter(
    (item) => item.monitorId === monitorId,
  );
  if (!items?.length) return null;
  return (
    <p className="flex flex-wrap items-center gap-x-3 text-sm text-muted-foreground">
      <span>{t('inventory.linked.equipment')}</span>
      {items.map((item) => (
        <Link
          key={item.assetUid}
          className={`underline underline-offset-4 ${TOUCH_LINK}`}
          to={assetPath(item.assetUid)}
        >
          {item.assetName}
        </Link>
      ))}
    </p>
  );
}
