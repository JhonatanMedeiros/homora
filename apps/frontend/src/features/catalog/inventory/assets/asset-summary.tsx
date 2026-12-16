import type { Asset } from '@homora/contracts';
import { t } from '@/i18n/index';
import {
  categoryName,
  fieldLabel,
  formatDay,
  formatMoney,
  kindName,
  lifecycleName,
} from '../labels';
import { Details, Section } from '../section';
import { whereabouts } from '../where';

const day = (date: string | null) => date && formatDay(date);

export function AssetSummaryCard({ asset }: { asset: Asset }) {
  const paid =
    asset.amount !== null && asset.currency
      ? formatMoney(asset.amount, asset.currency)
      : t('inventory.unknown');
  return (
    <Section title={t('inventory.details')}>
      <Details
        items={[
          [t('inventory.filter.kind'), kindName(asset.kind)],
          [t('inventory.category'), categoryName(asset.category)],
          [t('inventory.lifecycle'), lifecycleName(asset.lifecycle)],
          [t('inventory.manufacturer'), asset.manufacturer],
          [t('inventory.model'), asset.model],
          [t('inventory.serial'), asset.serial],
          [t('inventory.assetTag'), asset.assetTag],
          [t('inventory.location'), asset.location?.name],
          [t('inventory.where'), whereabouts(asset)],
          [t('inventory.locationNote'), asset.locationNote],
          [t('inventory.supplier'), asset.supplier],
          [t('inventory.purchaseDate'), day(asset.purchaseDate)],
          [t('inventory.amount'), paid],
          [t('inventory.warrantyUntil'), day(asset.warrantyUntil)],
          [t('inventory.nextReview'), day(asset.nextReview)],
          ...asset.specs.map(
            (spec) => [fieldLabel(spec), `${spec.value} ${spec.unit}`.trim()] as const,
          ),
        ]}
      />
      {asset.notes ? <p className="break-words whitespace-pre-wrap">{asset.notes}</p> : null}
    </Section>
  );
}
