import { Badge } from '@homora/ui/badge';
import type { AssetSummary } from '@homora/contracts';
import { t } from '@/i18n/index';
import { formatDay, lifecycleName } from '../labels';

/** What needs attention about an item, in words rather than color alone. */
export function AssetBadges({ item }: { item: AssetSummary }) {
  return (
    <>
      {item.archived ? <Badge variant="outline">{t('inventory.archived')}</Badge> : null}
      {item.lifecycle === 'active' ? null : (
        <Badge variant="secondary">{lifecycleName(item.lifecycle)}</Badge>
      )}
      {item.warranty === 'expired' ? (
        <Badge variant="destructive">{t('inventory.warranty.expired')}</Badge>
      ) : null}
      {item.warranty === 'expiring' && item.warrantyUntil ? (
        <Badge variant="outline">
          {t('inventory.warrantyEnds', { date: formatDay(item.warrantyUntil) })}
        </Badge>
      ) : null}
      {item.review === 'overdue' ? (
        <Badge variant="destructive">{t('inventory.review.overdue')}</Badge>
      ) : null}
      {item.review === 'due' ? <Badge variant="outline">{t('inventory.review.due')}</Badge> : null}
    </>
  );
}
