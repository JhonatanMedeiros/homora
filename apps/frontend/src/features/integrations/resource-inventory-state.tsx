import { Alert, AlertDescription } from '@homora/ui/alert';
import { Button } from '@homora/ui/button';
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@homora/ui/empty';
import { RowListSkeleton } from '@/components/skeletons';
import { t } from '@/i18n';
import type { useResourceInventory } from './use-resource-inventory';

type Inventory = ReturnType<typeof useResourceInventory>['inventory'];

/** What stands in for the table: loading, the error with a retry, or nothing to show. */
export function ResourceInventoryState({
  inventory,
  total,
  shown,
  onRetry,
}: {
  inventory: Inventory;
  total: number;
  shown: number;
  onRetry: () => void;
}) {
  if (inventory.status === 'loading') return <RowListSkeleton label={t('resources.loading')} />;
  if (inventory.status === 'error')
    return (
      <Alert variant="destructive">
        <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
          <span>{inventory.message}</span>
          <Button type="button" variant="outline" size="sm" onClick={onRetry}>
            {t('resources.retry')}
          </Button>
        </AlertDescription>
      </Alert>
    );
  if (total === 0)
    return (
      <Empty className="border border-dashed">
        <EmptyHeader>
          <EmptyTitle className="font-label text-lg">{t('resources.empty')}</EmptyTitle>
          <EmptyDescription>{t('resources.emptyHint')}</EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  if (shown === 0)
    return (
      <Empty className="border border-dashed">
        <EmptyHeader>
          <EmptyTitle className="font-label text-lg">{t('resources.noMatch')}</EmptyTitle>
        </EmptyHeader>
      </Empty>
    );
  return null;
}
