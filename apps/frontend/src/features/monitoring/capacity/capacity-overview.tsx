import { MaturityBadge } from '@/components/maturity-badge';
import { PageHeader } from '@/components/page-header';
import { t } from '@/i18n/index';
import { AddMetric } from './capacity-add-sheet';
import { ImportedDrafts } from './capacity-drafts';
import { MetricList } from './capacity-metric-list';
import { useSourceOptions } from './use-source-options';

export function CapacityOverview() {
  const options = useSourceOptions();
  return (
    <section aria-label={t('capacitySettings.title')} className="flex min-w-0 flex-col gap-6">
      <PageHeader
        title={t('capacitySettings.title')}
        badge={<MaturityBadge maturity="beta" />}
        description={t('capacitySettings.pageHint')}
        actions={<AddMetric options={options} />}
      />
      <ImportedDrafts options={options} />
      <MetricList />
    </section>
  );
}
