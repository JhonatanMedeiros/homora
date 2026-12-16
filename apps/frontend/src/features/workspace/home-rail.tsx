import { PanelRight, Star } from 'lucide-react';
import type { HostRailItem } from '@/features/topology/hosts';
import { Button } from '@homora/ui/button';
import { STATUS_FILTERS, type StatusFilter } from '@/features/workspace/status-filter-model';
import { cn } from '@homora/ui/lib/utils';
import { t } from '@/i18n';

import { HostsBlock, ITEM, ProbesBlock, type RailProbe } from './home-rail-blocks';

type Group = { name: string; total: number; down: number };
/** A monitor without a card: shown by name and state, and opens the probes screen. */

type Props = {
  statusFilter: StatusFilter;
  counts: Record<StatusFilter, number>;
  onStatusFilter: (filter: StatusFilter) => void;
  groups: Group[];
  selectedGroup: string | null;
  onSelectGroup: (name: string | null) => void;
  /** Favorites: shown only when something is pinned, or while the view is on. */
  favorites: { count: number; active: boolean; onToggle: () => void };
  /** Proxmox nodes that run cards, under the groups; hidden when there are none. */
  hosts?: { items: HostRailItem[]; onSelect: (item: HostRailItem) => void };
  /** Probes to list under the groups; hidden when there are none. */
  probes?: { items: RailProbe[]; onOpen: () => void };
  /** The widget column of the Services view; absent where there is no such column. */
  widgets?: { shown: boolean; onToggle: () => void };
  /** Organize mode keeps the frame; the rail then only jumps to a group. */
  organizing?: boolean;
};

const DOT: Record<StatusFilter, string | null> = {
  all: null,
  down: 'bg-destructive',
  degraded: 'bg-warning',
  maintenance: 'bg-info',
  ok: 'bg-success',
  unmeasured: 'bg-muted-foreground',
};

/**
 * Left rail of the wide Home: the views (the same four status filters, with the same counts) and
 * the groups with their health. Narrow screens keep the chips and the options sheet instead.
 */
export function HomeRail({
  statusFilter,
  counts,
  onStatusFilter,
  groups,
  selectedGroup,
  onSelectGroup,
  favorites,
  hosts,
  probes,
  widgets,
  organizing = false,
}: Props) {
  if (organizing)
    return (
      <nav aria-label={t('rail.label')} className="flex flex-col gap-0.5 text-sm">
        <h2 className="px-2.5 pb-1 text-xs font-medium text-muted-foreground">
          {t('rail.groups')}
        </h2>
        {groups.map((group) => (
          <Button
            variant="ghost"
            key={group.name}
            type="button"
            onClick={() =>
              [...document.querySelectorAll<HTMLElement>('[data-group]')]
                .find((section) => section.dataset.group === group.name)
                ?.scrollIntoView?.({ block: 'start' })
            }
            className={cn(
              'h-auto p-0 whitespace-normal font-normal',
              ITEM,
              'text-muted-foreground',
            )}
          >
            <span className="truncate">{group.name}</span>
            <span className="font-mono text-xs tabular-nums">{group.total}</span>
          </Button>
        ))}
      </nav>
    );
  return (
    <nav aria-label={t('rail.label')} className="flex flex-col gap-5 text-sm">
      <section aria-label={t('filter.byStatus')} className="flex flex-col gap-0.5">
        <h2 className="px-2.5 pb-1 text-xs font-medium text-muted-foreground">{t('rail.views')}</h2>
        {STATUS_FILTERS.map((filter) => {
          const on = statusFilter === filter;
          return (
            <Button
              variant="ghost"
              key={filter}
              type="button"
              aria-pressed={on}
              onClick={() => onStatusFilter(filter)}
              className={cn(
                'h-auto p-0 whitespace-normal font-normal',
                ITEM,
                on ? 'bg-accent text-accent-foreground' : 'text-muted-foreground',
              )}
            >
              <span className="flex items-center gap-2">
                {DOT[filter] && (
                  <span
                    aria-hidden="true"
                    className={cn(
                      'size-2 rounded-full',
                      DOT[filter],
                      counts[filter] === 0 && !on && 'opacity-40',
                    )}
                  />
                )}
                {t(`filter.status.${filter}`)}
              </span>
              <span className="font-mono text-xs tabular-nums">{counts[filter]}</span>
            </Button>
          );
        })}
        {probes && probes.items.length > 0 && (
          <p className="px-2.5 py-0.5 text-xs text-muted-foreground">
            {t(probes.items.length === 1 ? 'rail.includes.one' : 'rail.includes.other', {
              count: probes.items.length,
            })}
          </p>
        )}
        {(favorites.count > 0 || favorites.active) && (
          <Button
            variant="ghost"
            type="button"
            aria-pressed={favorites.active}
            onClick={favorites.onToggle}
            className={cn(
              'h-auto p-0 whitespace-normal font-normal',
              ITEM,
              favorites.active ? 'bg-accent text-accent-foreground' : 'text-muted-foreground',
            )}
          >
            <span className="flex items-center gap-2">
              <Star aria-hidden="true" className="size-3.5" />
              {t('rail.favorites')}
            </span>
            <span className="font-mono text-xs tabular-nums">{favorites.count}</span>
          </Button>
        )}
      </section>
      {groups.length > 1 && (
        <section aria-label={t('filter.byCategory')} className="flex flex-col gap-0.5">
          <h2 className="px-2.5 pb-1 text-xs font-medium text-muted-foreground">
            {t('rail.groups')}
          </h2>
          {[null, ...groups].map((group) => {
            const name = group?.name ?? null;
            const on = selectedGroup === name;
            return (
              <Button
                variant="ghost"
                key={name ?? '__all__'}
                type="button"
                aria-pressed={on}
                onClick={() => onSelectGroup(name)}
                className={cn(
                  'h-auto p-0 whitespace-normal font-normal',
                  ITEM,
                  on ? 'bg-accent text-accent-foreground' : 'text-muted-foreground',
                )}
              >
                <span className="truncate">{name ?? t('filter.all')}</span>
                <span className="flex shrink-0 items-center gap-1.5 font-mono text-xs tabular-nums">
                  {group && group.down > 0 && (
                    <span className="flex items-center gap-1 text-destructive">
                      <span aria-hidden="true" className="size-2 rounded-full bg-destructive" />
                      <span className="sr-only">{t('filter.status.down')}</span>
                      {group.down}
                    </span>
                  )}
                  {group ? group.total : groups.reduce((sum, item) => sum + item.total, 0)}
                </span>
              </Button>
            );
          })}
        </section>
      )}
      {hosts && hosts.items.length > 0 && <HostsBlock {...hosts} />}
      {probes && probes.items.length > 0 && <ProbesBlock {...probes} />}
      {widgets && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-pressed={widgets.shown}
          onClick={widgets.onToggle}
          className="justify-start text-muted-foreground"
        >
          <PanelRight />
          {widgets.shown ? t('rail.hideWidgets') : t('rail.showWidgets')}
        </Button>
      )}
    </nav>
  );
}
