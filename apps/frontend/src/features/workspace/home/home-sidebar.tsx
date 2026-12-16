import { HomeRail } from '@/features/workspace/home-rail';
import type { BrowseState } from '@/features/workspace/filters/index';
import type { Health } from '@/features/workspace/health/index';
import { hostRailItems } from '@/features/topology/hosts';
import type { useHostInventory } from '@/features/topology/use-host-inventory';
import type { useServices } from '@/features/catalog/use-services';
import { t } from '@/i18n';

type Props = {
  data: ReturnType<typeof useServices>;
  hostData: ReturnType<typeof useHostInventory>;
  health: Health;
  browse: BrowseState;
  /** The groups of the current page. */
  categories: string[];
  /** Hosts are shown by the Services view, arranged by host. */
  onShowHosts: () => void;
  onProbes: () => void;
  widgets?: { shown: boolean; onToggle: () => void };
  organizing?: boolean;
};

/** The left column of Services on wide screens. */
export function HomeSidebar({
  data,
  hostData,
  health,
  browse,
  categories,
  onShowHosts,
  onProbes,
  widgets,
  organizing,
}: Props) {
  const { services } = data;
  const pinned = services.filter((service) => service.pinned).length;
  return (
    <aside aria-label={t('rail.label')} className="sticky top-4 self-start">
      <HomeRail
        organizing={organizing}
        statusFilter={browse.statusFilter}
        counts={health.countsWithProbes}
        onStatusFilter={browse.setStatusFilter}
        groups={categories.map((name) => {
          const members = services.filter((service) => service.category === name);
          return {
            name,
            total: members.length,
            down: members.filter((service) => health.isDown(service)).length,
          };
        })}
        selectedGroup={browse.selected}
        onSelectGroup={browse.setSelected}
        favorites={{
          count: pinned,
          active: browse.favoritesOnly,
          onToggle: () => {
            browse.setFavoritesOnly(!browse.favoritesOnly);
          },
        }}
        hosts={{
          items: hostRailItems(services, hostData.connections, hostData.inventories, health.isDown),
          onSelect: (item) => {
            browse.setNodeFilter({ connectionId: item.connectionId, node: item.node });
            onShowHosts();
          },
        }}
        probes={{ items: health.allProbes, onOpen: onProbes }}
        widgets={widgets}
      />
    </aside>
  );
}
