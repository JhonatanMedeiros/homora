import { t } from '@/i18n/index';
import { CapacityHistory } from './capacity-history';
import { CapacityMaintenance, CapacitySuppressedEvents } from './capacity-maintenance';
import { RetireMetric } from './capacity-retire';
import { RuleEditor } from './capacity-rule';
import type { Series } from './capacity-state';

export function DetailPanels({ item }: { item: Series }) {
  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <RuleEditor item={item} />
      <div className="flex min-w-0 flex-col gap-4">
        <section className="flex min-w-0 flex-col gap-3 rounded-lg border bg-card p-4">
          <h2 className="text-base font-semibold">{t('capacitySettings.details')}</h2>
          <CapacityHistory item={item} />
        </section>
        <section className="flex min-w-0 flex-col gap-3 rounded-lg border bg-card p-4">
          <CapacityMaintenance item={item} />
          <CapacitySuppressedEvents id={item.id} />
        </section>
        <RetireMetric item={item} />
      </div>
    </div>
  );
}
