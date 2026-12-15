import type { AssetPage } from '@homora/contracts';
import { EmptyNote } from '@/components/empty-note';
import { t } from '@/i18n';
import { AssetList } from './asset-list';
import { Pager } from './pager';

export function AssetResults({
  data,
  filtered,
  onPage,
}: {
  data: AssetPage;
  filtered: boolean;
  onPage: (page: number) => void;
}) {
  return (
    <div className="flex flex-col gap-3">
      <p aria-live="polite" className="text-sm text-muted-foreground">
        {t('inventory.results', { count: data.total })}
      </p>
      {data.items.length > 0 ? (
        <AssetList items={data.items} />
      ) : (
        <EmptyNote>{filtered ? t('inventory.noMatch') : t('inventory.empty')}</EmptyNote>
      )}
      <Pager page={data.page} pageSize={data.pageSize} total={data.total} onPage={onPage} />
    </div>
  );
}
