/** The filters asked for less often, and the way back to everything. */
import { networkSourceRoutes } from '@homora/contracts';
import { DEVICE_LINK_TYPES, DEVICE_STATES } from '@homora/shared';
import { Button } from '@homora/ui/button';
import { Disclosure } from '@homora/ui/disclosure';
import { useApiQuery } from '@/lib/server-state';
import { t } from '@/i18n';
import { linkName, stateName } from '../device-text';
import { FilterSelect } from './filter-select';
import type { useDeviceFilters } from './use-device-filters';

export function MoreFilters({ filters }: { filters: ReturnType<typeof useDeviceFilters> }) {
  const sources = useApiQuery(networkSourceRoutes.list).data?.sources ?? [];
  const { query, set } = filters;
  const filtered = Boolean(query.q || query.state || query.link || query.source || query.attention);
  return (
    <div className="flex flex-wrap items-start justify-between gap-2">
      {/* Open from the start when the address already asks for something only it holds. */}
      <Disclosure
        label={t('netdev.moreFilters')}
        defaultOpen={Boolean(query.source) || !filters.quick}
        className="min-w-0 flex-1"
      >
        <div className="grid gap-3 pt-2 sm:grid-cols-3">
          <FilterSelect
            label={t('netdev.state')}
            value={query.state}
            choices={DEVICE_STATES.map((value) => [value, stateName(value)])}
            onChange={(value) => set('state', value)}
          />
          <FilterSelect
            label={t('netdev.link')}
            value={query.link}
            choices={DEVICE_LINK_TYPES.map((value) => [value, linkName(value)])}
            onChange={(value) => set('link', value)}
          />
          {sources.length > 0 ? (
            <FilterSelect
              label={t('netdev.source')}
              value={query.source}
              choices={[
                ['manual', t('netdev.source.manual')],
                ...sources.map((item) => [String(item.connectionId), item.name] as const),
              ]}
              onChange={(value) => set('source', value)}
            />
          ) : null}
        </div>
      </Disclosure>
      {filtered ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="pointer-coarse:h-11"
          onClick={filters.clear}
        >
          {t('netdev.clear')}
        </Button>
      ) : null}
    </div>
  );
}
