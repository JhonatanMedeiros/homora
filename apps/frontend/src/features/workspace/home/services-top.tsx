import { FormError } from '@/components/form-error';
import { StaleStatusAlert } from '@/features/catalog/stale-status-alert';
import { HealthPill } from '@/features/workspace/health/index';
import { ServiceOptionsSheet } from '@/features/workspace/service-options-sheet';
import { OrganizeToggle } from '@/features/workspace/service-view-toolbar';
import { ServicesArrangements } from './services-arrangements';
import { ServicesFilterBar } from './services-filter-bar';
import { FilterPresetsBar } from '@/features/workspace/filters/index';
import {
  ServicesCategoryFilter,
  ServicesHeader,
  ServicesNotices,
  ServicesTagFilter,
} from './services-sections';
import type { ServicesScreen } from './use-services-screen';

/** Everything above the groups: title, health, notices, filters and the way to arrange. */
export function ServicesTop({ screen }: { screen: ServicesScreen }) {
  const { data, navigate, services, countsWithProbes, probeStatusItems, toolbar } = screen;
  const { mobile, organizing, hostView, statusFilter, setStatusFilter } = screen;
  const { selected, setSelected, tagFilter, setTagFilter, favoritesOnly, setFavoritesOnly } =
    screen;
  const { sources, health, impacts, hostPaths, uptimeRange, details, acknowledge, groupError } =
    screen;
  const categoryFilter = <ServicesCategoryFilter screen={screen} />;
  return (
    <>
      <ServicesHeader screen={screen} />
      <HealthPill
        data={data}
        sources={sources}
        health={health}
        impacts={impacts}
        hostPaths={hostPaths}
        range={uptimeRange}
        onService={details.open}
        onProbes={() => navigate('/manage/probes')}
        onConnections={() => navigate('/manage/integrations')}
        onAcknowledge={(members, minutes) => void acknowledge(members, minutes)}
      />
      <StaleStatusAlert data={data} />
      <FormError>{groupError}</FormError>
      <ServicesNotices screen={screen} />

      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 empty:hidden">
        <ServicesFilterBar screen={screen} />
        {!organizing && !hostView && services.length > 0 && (
          <FilterPresetsBar
            active={{ statusFilter, category: selected, tag: tagFilter, favoritesOnly }}
            onApply={(next) => {
              setStatusFilter(next.statusFilter);
              setSelected(next.category);
              setTagFilter(next.tag);
              setFavoritesOnly(next.favoritesOnly);
            }}
          />
        )}
        <ServicesTagFilter screen={screen} />
      </div>
      {!organizing && mobile && services.length > 0 && (
        <div className="flex items-center gap-2">
          <div className="min-w-0 flex-1">{categoryFilter}</div>
          <ServiceOptionsSheet
            toolbar={toolbar}
            status={
              hostView
                ? undefined
                : {
                    selected: statusFilter,
                    counts: countsWithProbes,
                    onSelect: setStatusFilter,
                    probes: probeStatusItems.length,
                  }
            }
          />
        </div>
      )}
      {!organizing && mobile && services.length === 0 && (
        <OrganizeToggle organizing={organizing} onToggle={toolbar.onToggleOrganizing} />
      )}
      {!(mobile && !organizing) && categoryFilter}
      <ServicesArrangements screen={screen} />
    </>
  );
}
