/** One press for the lists people ask for, each saying how many it holds. */
import { ToggleGroup, ToggleGroupItem } from '@homora/ui/toggle-group';
import type { NetworkDevicePage } from '@homora/contracts';
import { WEAK_SIGNAL_DBM } from '@homora/shared';
import { t } from '@/i18n';
import { QUICK, type Quick, type useDeviceFilters } from './use-device-filters';

export function QuickFilters({
  filters,
  counts,
}: {
  filters: ReturnType<typeof useDeviceFilters>;
  counts: NetworkDevicePage['counts'] | undefined;
}) {
  return (
    <div className="flex flex-col gap-1">
      <ToggleGroup
        type="single"
        variant="outline"
        spacing={2}
        value={filters.quick ?? ''}
        onValueChange={(value) => filters.setQuick((value || 'all') as Quick)}
        aria-label={t('netdev.quick')}
        className="w-full flex-wrap"
      >
        {QUICK.map((item) => (
          <ToggleGroupItem
            key={item}
            value={item}
            className="gap-1.5 data-[state=on]:border-primary data-[state=on]:bg-primary/15 data-[state=on]:text-accent-text pointer-coarse:h-11"
          >
            {t(`netdev.quick.${item}`)}
            {counts ? <span className="font-mono tabular-nums">{counts[item]}</span> : null}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      {filters.quick === 'attention' ? (
        <p className="text-xs text-muted-foreground">
          {t('netdev.quick.attentionHint', { value: WEAK_SIGNAL_DBM })}
        </p>
      ) : null}
    </div>
  );
}
