import type { NetworkDevicePage } from '@homora/contracts';
import { Input } from '@homora/ui/input';
import { t } from '@/i18n';
import { MoreFilters } from './more-filters';
import { QuickFilters } from './quick-filters';
import type { useDeviceFilters } from './use-device-filters';

export function DeviceFilters({
  filters,
  counts,
}: {
  filters: ReturnType<typeof useDeviceFilters>;
  counts: NetworkDevicePage['counts'] | undefined;
}) {
  const { query, set } = filters;
  return (
    <div role="search" aria-label={t('netdev.search')} className="flex flex-col gap-3">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <QuickFilters filters={filters} counts={counts} />
        <Input
          type="search"
          aria-label={t('netdev.search')}
          placeholder={t('netdev.searchHint')}
          value={query.q ?? ''}
          onChange={(event) => set('q', event.target.value)}
          className="lg:w-64"
        />
      </div>
      <MoreFilters filters={filters} />
    </div>
  );
}
