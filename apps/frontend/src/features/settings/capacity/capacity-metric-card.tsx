import { useState } from 'react';
import { capacity, type ResponseOf } from '@homora/contracts';
import { Button } from '@homora/ui/button';
import { t } from '@/i18n/index';
import { CapacityHistory } from './capacity-history';
import { CapacityMaintenance, CapacitySuppressedEvents } from './capacity-maintenance';
import { RuleEditor } from './capacity-rule';

type Series = ResponseOf<typeof capacity.list>['series'][number];
function CapacityHistoryPanel({ item }: { item: Series }) {
  const [open, setOpen] = useState(false);
  return (
    <details onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary className="cursor-pointer py-3 text-sm font-medium">
        {t('capacitySettings.details')}
      </summary>
      {open && <CapacityHistory item={item} />}
    </details>
  );
}

export function CapacityMetricCard({
  item,
  onError,
  onRetire,
}: {
  item: Series;
  onError: () => void;
  onRetire: (item: Series) => void;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-3 rounded-lg border p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <strong className="break-words">{item.resourceName}</strong>
        <span className="text-sm text-muted-foreground">
          {t(
            item.metric === 'cpu'
              ? 'capacity.cpu'
              : item.metric === 'memory'
                ? 'capacity.memory'
                : 'capacity.disk',
          )}
        </span>
      </div>
      <RuleEditor item={item} onError={onError} />
      <CapacityMaintenance item={item} onError={onError} />
      <CapacitySuppressedEvents id={item.id} />
      <CapacityHistoryPanel item={item} />
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="w-fit"
        onClick={() => onRetire(item)}
      >
        {t('capacitySettings.retire')}
      </Button>
    </div>
  );
}
