import { Link } from 'react-router';
import { Boxes } from 'lucide-react';
import type { AssetPage } from '@homora/contracts';
import { Button } from '@homora/ui/button';
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@homora/ui/empty';
import { EmptyNote } from '@/components/empty-note';
import { t } from '@/i18n/index';
import { AssetList } from './asset-list';
import { Pager } from '../pager';
import { newAssetPath } from '../paths';

export function AssetResults({
  data,
  filtered,
  onPage,
}: {
  data: AssetPage;
  filtered: boolean;
  onPage: (page: number) => void;
}) {
  if (data.items.length === 0 && !filtered) {
    return (
      <Empty className="border">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <Boxes aria-hidden="true" />
          </EmptyMedia>
          <EmptyTitle>{t('inventory.title')}</EmptyTitle>
          <EmptyDescription>{t('inventory.empty')}</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button asChild variant="outline" size="sm">
            <Link to={newAssetPath}>{t('inventory.add')}</Link>
          </Button>
        </EmptyContent>
      </Empty>
    );
  }
  return (
    <div className="flex flex-col gap-3">
      <p aria-live="polite" className="text-sm text-muted-foreground">
        {data.total === 1
          ? t('inventory.results_one', { count: data.total })
          : t('inventory.results', { count: data.total })}
      </p>
      {data.items.length > 0 ? (
        <AssetList items={data.items} />
      ) : (
        <EmptyNote>{t('inventory.noMatch')}</EmptyNote>
      )}
      <Pager page={data.page} pageSize={data.pageSize} total={data.total} onPage={onPage} />
    </div>
  );
}
