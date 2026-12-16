import { Alert, AlertDescription } from '@homora/ui/alert';
import { Button } from '@homora/ui/button';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import type { Asset } from '@homora/contracts';
import { PageHeader } from '@/components/page-header';
import { t } from '@/i18n/index';
import { AssetBadges } from './asset-badges';
import { AssetSummaryCard } from './asset-summary';
import { DuplicateButton } from './duplicate-button';
import { assetPath, editAssetPath, labelPath } from '../paths';
import { TOUCH_LINK } from '../link-class';

function Duplicates({ items }: { items: Asset['duplicates'] }) {
  if (items.length === 0) return null;
  return (
    <Alert>
      <AlertDescription>
        {t('inventory.duplicates')}
        <ul className="list-disc pl-5">
          {items.map((item) => (
            <li key={item.uid}>
              <Link className={`underline ${TOUCH_LINK}`} to={assetPath(item.uid)}>
                {item.name}
              </Link>{' '}
              ({t(`inventory.duplicate.${item.reason}`)})
            </li>
          ))}
        </ul>
      </AlertDescription>
    </Alert>
  );
}

export function AssetDetail({
  asset,
  onDuplicated,
  actions,
  children,
}: {
  asset: Asset;
  onDuplicated: (copy: Asset) => void;
  actions?: ReactNode;
  /** The record's relations: parts, maintenance, monitoring, addresses and energy. */
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={asset.name}
        actions={
          <>
            <AssetBadges item={asset} />
            {asset.archived ? null : (
              <Button asChild size="sm">
                <Link to={editAssetPath(asset.uid)}>{t('inventory.edit')}</Link>
              </Button>
            )}
            <DuplicateButton asset={asset} onDuplicated={onDuplicated} />
            <Button asChild variant="outline" size="sm">
              <Link to={labelPath(asset.uid)}>{t('inventory.labels.one')}</Link>
            </Button>
            {actions}
          </>
        }
      />
      <Duplicates items={asset.duplicates} />
      <AssetSummaryCard asset={asset} />
      {children}
    </div>
  );
}
