import { Card, CardContent, CardHeader, CardTitle } from '@homora/ui/card';
import { Link } from 'react-router';
import { inventoryAssetRoutes } from '@homora/contracts';
import { useApiQuery } from '@/lib/server-state';
import { t } from '@/i18n';
import { assetPath } from './paths';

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
                <Link className="underline underline-offset-4" to={assetPath(item.uid)}>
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
