import { Button } from '@homora/ui/button';
import { hostLabel } from '@/features/topology/hosts';
import { ServicesSkeleton } from '@/components/skeletons';
import { ServiceGroups } from '@/features/workspace/groups/index';
import { KeepFocus } from '@/features/workspace/keep-focus';
import { BulkActionBar } from '@/features/workspace/organize/index';
import { ServiceTable } from '@/features/workspace/table/index';
import { ServicesEmpty } from '@/features/catalog/services-empty';
import { t } from '@/i18n';

import type { ServicesScreen } from './use-services-screen';

type GroupsProps = Parameters<typeof ServiceGroups>[0];

/** What the groups show: the cards, their state and what is known about them. */
function groupData(screen: ServicesScreen): GroupsProps['data'] {
  const { services, groupRows, statuses, sortedIn, blockedIds, pages, pageIdOf } = screen;
  const { cardWidgets, resourceLinks, uptimeRange, uptime, overview, inMaintenance } = screen;
  const { tagMap, allCategories, impacts, dependencyNotes, shownGroups } = screen;
  return {
    groups: shownGroups,
    services,
    groupRows,
    pages,
    allCategories,
    pageIdOf,
    sortedIn,
    statuses,
    blockedIds,
    widgets: cardWidgets,
    resourceLink: resourceLinks.byService,
    uptime,
    uptimeRange,
    monitorSettings: overview?.settings,
    incidents: overview?.open,
    maintenanceUntil: Object.fromEntries(
      Object.entries(inMaintenance).map(([id, window]) => [id, window.endsAt]),
    ),
    tags: tagMap,
    impacts,
    dependencyNotes,
  };
}

/** What a card and a group can do. */
function groupActions(screen: ServicesScreen): GroupsProps['actions'] {
  const { data, setResourceReview, setUptimeRange, setTagFilter, hostData, openForm } = screen;
  const { beginRename, setRemovingGroup, details, setConfirming, remove, moveToGroup } = screen;
  const { reorder } = screen;
  return {
    onUptimeRangeChange: setUptimeRange,
    onTag: setTagFilter,
    hostOf: (service) => hostLabel(service, hostData.connections, hostData.inventories),
    onEditService: openForm,
    onDetails: (service) => details.open(service.id),
    onToggleSelect: screen.bulk.toggle,
    onRemoveService: (service) => void remove(service),
    onCancelRemoval: (id) => setConfirming((current) => (current === id ? null : current)),
    onResource: setResourceReview,
    onPlaceService: (service, position, total) =>
      void reorder(data.placeService(service, position), position, service, total),
    onMoveServiceToGroup: (service, group) => void moveToGroup(service, group),
    onMoveGroup: (category, direction) => void reorder(data.moveGroup(category, direction)),
    onMoveGroupToPage: (group, pageId) => void reorder(data.moveGroupToPage(group.id, pageId)),
    onSetGroupColumns: (group, columns) => void reorder(data.setGroupColumns(group.id, columns)),
    onRenameGroup: (group) => {
      beginRename(group.id, group.name);
    },
    onRemoveGroup: (group) => setRemovingGroup({ id: group.id, name: group.name }),
  };
}

/** The cards, by group, with everything a card shows and can do. */
export function ServicesGroupList({ screen }: { screen: ServicesScreen }) {
  const { showDescriptions, collapseHealthy, list, organizing, focusService, focusNonce } = screen;
  const { hostView, compact, isDown, confirming, awaitingWidgets, view } = screen;
  if (hostView || awaitingWidgets) return null;
  // Organize mode shows its rows whatever the layout.
  if (view === 'table' && !organizing) return <ServicesTable screen={screen} />;
  const groups = (
    <ServiceGroups
      data={groupData(screen)}
      presentation={{
        organizing,
        list,
        compact,
        grid: view === 'grid',
        stale: screen.data.statusError,
        collapseHealthy,
        isDown,
        showDescriptions,
        revealServiceId: focusService?.id,
        revealNonce: focusNonce,
        confirming,
        selectedIds: screen.bulk.selectedIds,
      }}
      actions={groupActions(screen)}
    />
  );
  return view === 'grid' ? <KeepFocus>{groups}</KeepFocus> : groups;
}

/** The same cards as one flat table. */
function ServicesTable({ screen }: { screen: ServicesScreen }) {
  const { shownGroups, uptimeRange, data, details } = screen;
  const services = shownGroups.flatMap((group) => group.items);
  if (services.length === 0) return null;
  return (
    <KeepFocus>
      <ServiceTable
        services={services}
        sources={groupData(screen)}
        uptimeRange={uptimeRange}
        stale={data.statusError}
        onDetails={(service) => details.open(service.id)}
      />
    </KeepFocus>
  );
}

/** On a phone, the bar that ends Organize mode. */
function OrganizeBar({ screen }: { screen: ServicesScreen }) {
  const { setOrganizing, setConfirming } = screen;
  return (
    <div className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-between gap-3 border-t bg-card px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] md:hidden">
      <span className="font-mono text-xs text-muted-foreground">{t('organize.bar')}</span>
      <Button
        type="button"
        aria-label={t('organize.finish')}
        onClick={() => {
          setOrganizing(false);
          setConfirming(null);
        }}
      >
        {t('page.done')}
      </Button>
    </div>
  );
}

/** The phone Organize bar, the first load, and what an empty page says. */
export function ServicesStates({ screen }: { screen: ServicesScreen }) {
  const { data, onAddService, services, paged, tagFilter, setTagFilter, statusFilter } = screen;
  const { setStatusFilter, selected, setSelected, favoritesOnly, setFavoritesOnly, list } = screen;
  const { organizing, hostView, categories, groups, probeViews, awaitingWidgets, allCategories } =
    screen;
  const { bulk } = screen;
  const loading = !data.loadError && (!data.loaded || awaitingWidgets);
  const ready = !data.loadError && data.loaded && !awaitingWidgets;
  return (
    <>
      {organizing && (
        <>
          <BulkActionBar
            selected={bulk.selected}
            totalCount={services.length}
            categories={allCategories}
            busy={bulk.busy}
            onSelectAll={bulk.selectAll}
            onClear={bulk.clear}
            onMoveToGroup={(group) => void bulk.bulkMove(group)}
            onAddTag={(tag) => void bulk.bulkAddTag(tag)}
            onScheduleMaintenance={() => void bulk.bulkMaintenance1h()}
          />
          <OrganizeBar screen={screen} />
        </>
      )}
      {loading && <ServicesSkeleton label={t('common.loading')} list={list} />}
      {ready && paged && !hostView && categories.length === 0 && (
        <p className="text-sm text-muted-foreground">{t('pages.empty')}</p>
      )}
      {ready &&
        groups.length === 0 &&
        !hostView &&
        !(paged && categories.length === 0) &&
        !(services.length > 0 && probeViews.length > 0) && (
          <ServicesEmpty
            hasServices={services.length > 0}
            onAdd={onAddService}
            calm={statusFilter === 'down' && !tagFilter && !selected}
            onClearFilters={
              statusFilter !== 'all' || tagFilter || selected || favoritesOnly
                ? () => {
                    setStatusFilter('all');
                    setTagFilter(null);
                    setSelected(null);
                    setFavoritesOnly(false);
                  }
                : undefined
            }
          />
        )}
    </>
  );
}
