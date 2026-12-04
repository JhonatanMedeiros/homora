import { Button } from '@homora/ui/button';
import { hostLabel } from '@/features/topology/hosts';
import { ServicesSkeleton } from '@/components/skeletons';
import { ServiceGroups } from '@/features/workspace/service-groups';
import { ServicesEmpty } from '@/features/catalog/services-empty';
import { t } from '@/i18n';

import type { ServicesScreen } from './use-services-screen';

/** The cards, by group, with everything a card shows and can do. */
export function ServicesGroupList({ screen }: { screen: ServicesScreen }) {
  const {
    data,
    services,
    groupRows,
    statuses,
    sortedIn,
    blockedIds,
    pages,
    pageIdOf,
    cardWidgets,
    resourceLinks,
    setResourceReview,
    showDescriptions,
    uptimeRange,
    setUptimeRange,
    collapseHealthy,
    uptime,
    overview,
    inMaintenance,
    tagMap,
    setTagFilter,
    list,
    organizing,
    focusService,
    focusNonce,
    hostView,
    openForm,
    hostData,
    beginRename,
    setRemovingGroup,
    compact,
    allCategories,
    isDown,
    impacts,
    dependencyNotes,
    details,
    shownGroups,
    confirming,
    setConfirming,
    remove,
    moveToGroup,
    reorder,
  } = screen;
  return (
    <>
      {!hostView && (
        <ServiceGroups
          data={{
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
          }}
          presentation={{
            organizing,
            list,
            compact,
            collapseHealthy,
            isDown,
            showDescriptions,
            revealServiceId: focusService?.id,
            revealNonce: focusNonce,
            confirming,
          }}
          actions={{
            onUptimeRangeChange: setUptimeRange,
            onTag: setTagFilter,
            hostOf: (service) => hostLabel(service, hostData.connections, hostData.inventories),
            onEditService: openForm,
            onDetails: (service) => details.open(service.id),
            onRemoveService: (service) => void remove(service),
            onCancelRemoval: (id) => setConfirming((current) => (current === id ? null : current)),
            onResource: setResourceReview,
            onPlaceService: (service, position, total) =>
              void reorder(data.placeService(service, position), position, service, total),
            onMoveServiceToGroup: (service, group) => void moveToGroup(service, group),
            onMoveGroup: (category, direction) => void reorder(data.moveGroup(category, direction)),
            onMoveGroupToPage: (group, pageId) =>
              void reorder(data.moveGroupToPage(group.id, pageId)),
            onSetGroupColumns: (group, columns) =>
              void reorder(data.setGroupColumns(group.id, columns)),
            onRenameGroup: (group) => {
              beginRename(group.id, group.name);
            },
            onRemoveGroup: (group) => setRemovingGroup({ id: group.id, name: group.name }),
          }}
        />
      )}
    </>
  );
}

/** The phone Organize bar, the first load, and what an empty page says. */
export function ServicesStates({ screen }: { screen: ServicesScreen }) {
  const {
    data,
    onAddService,
    services,
    paged,
    tagFilter,
    setTagFilter,
    statusFilter,
    setStatusFilter,
    selected,
    setSelected,
    favoritesOnly,
    setFavoritesOnly,
    list,
    organizing,
    setOrganizing,
    hostView,
    categories,
    groups,
    probeViews,
    setConfirming,
  } = screen;
  return (
    <>
      {organizing && (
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
      )}
      {!data.loaded && !data.loadError && (
        <ServicesSkeleton label={t('common.loading')} list={list} />
      )}
      {data.loaded && !data.loadError && paged && !hostView && categories.length === 0 && (
        <p className="text-sm text-muted-foreground">{t('pages.empty')}</p>
      )}
      {data.loaded &&
        !data.loadError &&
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
