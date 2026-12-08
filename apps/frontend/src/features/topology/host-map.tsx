import { t } from '@/i18n';
import { HostMapCanvas } from './host-map-canvas';
import { HostMapEditingBanner } from './host-map-editing-banner';
import { HostMapHeader } from '@/features/topology/host-map-header';
import { HostMapPhoneNotice } from './host-map-phone-notice';
import { HostMapToolbar } from '@/features/topology/host-map-toolbar';
import { hostMapView } from './host-map-view';
import type { Props } from './host-map-props';
import { UnlinkedActions } from './host-map-unlinked-actions';
import { useHostMapState } from './use-host-map-state';

/**
 * Map of services by host. Nodes are containers, guests sit inside them, services are tiles. The
 * layout is automatic and deterministic, and the DOM (so keyboard focus) order equals the Host view
 * order, which stays the complete equivalent. Everything here is read-only toward the infrastructure:
 * the only writes are Homora's own host links and the "external" mark.
 */
export function HostMap(props: Props) {
  const base = useHostMapState(props);
  const { onListView, mobile, openAnyway, setOpenAnyway } = base;
  if (mobile && !openAnyway)
    return <HostMapPhoneNotice onListView={onListView} onOpenAnyway={() => setOpenAnyway(true)} />;
  const screen = hostMapView(base);
  const { editing, arrangement, connections, onHome, onRefresh, onAddService, preferences } =
    screen;
  const { setSelection, query, setQuery, filter, setFilter, groupBy, setGroupBy } = screen;
  const { connectionsOn, setConnectionsOn, setOverrides, search, view, hasDependencies } = screen;
  // Only the box of cards without a host offers to find and link their hosts.
  const unlinked = screen.canEdit ? (
    <UnlinkedActions
      suggestions={screen.suggestions}
      editing={screen.editing}
      services={screen.services}
    />
  ) : null;
  return (
    <section
      aria-label={t('map.title')}
      data-homora="host-map"
      className="fixed inset-0 z-40 flex flex-col bg-background"
      onKeyDown={(event) => {
        const typing = (event.target as HTMLElement).closest('input, textarea');
        if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z' && !typing) {
          event.preventDefault();
          arrangement.undo();
          return;
        }
        // An open menu handles its own Escape.
        if (event.key !== 'Escape' || event.defaultPrevented) return;
        if (editing.picking === null) {
          setSelection(null);
        } else {
          editing.setPicking(null);
        }
      }}
    >
      <HostMapHeader
        connections={connections}
        onHome={onHome}
        onRefresh={onRefresh}
        onListView={onListView}
        onAddService={onAddService}
      />
      <HostMapToolbar
        ref={search}
        query={query}
        onQueryChange={setQuery}
        filter={filter}
        onFilterChange={setFilter}
        counts={view.counts}
        groupBy={groupBy}
        onGroupByChange={setGroupBy}
        connections={connectionsOn}
        onConnectionsChange={setConnectionsOn}
        collapseHealthy={preferences.collapseHealthy}
        onCollapseHealthyChange={(on) => {
          setOverrides(new Map());
          preferences.setCollapseHealthy(on);
        }}
        hasDependencies={hasDependencies}
      />
      <HostMapEditingBanner screen={screen} />
      <p role="status" className="px-3 text-xs empty:hidden">
        {editing.message}
      </p>
      <HostMapCanvas
        screen={screen}
        mobile={mobile}
        unlinked={unlinked}
        onChangeHost={screen.onChangeHost}
      />
    </section>
  );
}
