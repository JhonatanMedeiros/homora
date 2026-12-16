import {
  FilterMenu,
  type FilterDot,
  type FilterMenuChip,
  type FilterMenuGroup,
} from '@/components/filter-menu';
import { t } from '@/i18n';
import type { StatusFilter } from '@/features/workspace/status-filter-model';
import type { ServicesScreen } from './use-services-screen';

const STATUS_OPTIONS: { value: Exclude<StatusFilter, 'all'>; dot: FilterDot }[] = [
  { value: 'down', dot: 'down' },
  { value: 'degraded', dot: 'warning' },
  { value: 'maintenance', dot: 'info' },
  { value: 'ok', dot: 'ok' },
  { value: 'unmeasured', dot: 'muted' },
];

/**
 * Unified Services filter bar: grouped FilterMenu popover (Status, Group, Tag, Favorites) plus
 * removable active chips (including active Proxmox host filters) and Clear all.
 */
export function ServicesFilterBar({ screen }: { screen: ServicesScreen }) {
  const {
    services,
    organizing,
    hostView,
    statusFilter,
    setStatusFilter,
    countsWithProbes,
    selected,
    setSelected,
    categories,
    allTags,
    tagFilter,
    setTagFilter,
    favoritesOnly,
    setFavoritesOnly,
    nodeFilter,
    setNodeFilter,
  } = screen;

  if (organizing || hostView || services.length === 0) return null;

  const groups: FilterMenuGroup[] = [
    {
      id: 'status',
      label: t('filter.group.status'),
      options: STATUS_OPTIONS.map((option) => ({
        value: option.value,
        label: t(`filter.status.${option.value}`),
        selected: statusFilter === option.value,
        count: countsWithProbes[option.value],
        dot: option.dot,
      })),
    },
    ...(categories.length > 1
      ? [
          {
            id: 'group',
            label: t('filter.group.category'),
            options: categories.map((category) => ({
              value: category,
              label: category,
              selected: selected === category,
              count: services.filter((service) => service.category === category).length,
            })),
          },
        ]
      : []),
    ...(allTags.length > 0
      ? [
          {
            id: 'tag',
            label: t('filter.group.tag'),
            options: allTags.map((tag) => ({
              value: tag,
              label: `#${tag}`,
              selected: tagFilter === tag,
            })),
          },
        ]
      : []),
    {
      id: 'favorites',
      label: t('filter.group.favorites'),
      options: [
        {
          value: 'only',
          label: t('filter.favoritesOnly'),
          selected: favoritesOnly,
          count: services.filter((service) => service.pinned).length,
        },
      ],
    },
  ];

  const chips: FilterMenuChip[] = [];
  if (statusFilter !== 'all') {
    chips.push({
      id: 'status',
      groupLabel: t('filter.group.status'),
      label: t(`filter.status.${statusFilter}`),
      onRemove: () => setStatusFilter('all'),
    });
  }
  if (selected !== null) {
    chips.push({
      id: 'group',
      groupLabel: t('filter.group.category'),
      label: selected,
      onRemove: () => setSelected(null),
    });
  }
  if (tagFilter !== null) {
    chips.push({
      id: 'tag',
      groupLabel: t('filter.group.tag'),
      label: `#${tagFilter}`,
      onRemove: () => setTagFilter(null),
    });
  }
  if (favoritesOnly) {
    chips.push({
      id: 'favorites',
      groupLabel: t('filter.group.favorites'),
      label: t('filter.favoritesOnly'),
      onRemove: () => setFavoritesOnly(false),
    });
  }
  if (nodeFilter) {
    chips.push({
      id: 'node',
      groupLabel: t('filter.group.host'),
      label: nodeFilter.node,
      onRemove: () => setNodeFilter(null),
    });
  }

  const handleToggle = (groupId: string, value: string) => {
    if (groupId === 'status') {
      const next = value as Exclude<StatusFilter, 'all'>;
      setStatusFilter(statusFilter === next ? 'all' : next);
      return;
    }
    if (groupId === 'group') {
      setSelected(selected === value ? null : value);
      return;
    }
    if (groupId === 'tag') {
      setTagFilter(tagFilter === value ? null : value);
      return;
    }
    if (groupId === 'favorites') {
      setFavoritesOnly(!favoritesOnly);
    }
  };

  const clearAll = () => {
    setStatusFilter('all');
    setSelected(null);
    setTagFilter(null);
    setFavoritesOnly(false);
    setNodeFilter(null);
  };

  return (
    <FilterMenu
      groups={groups}
      chips={chips}
      onToggle={handleToggle}
      onClearAll={clearAll}
      triggerLabel={t('filter.menu.button')}
      searchPlaceholder={t('filter.menu.search')}
      emptyLabel={t('filter.menu.empty')}
      clearAllLabel={t('filter.menu.clearAll')}
      removeLabel={(label) => t('filter.menu.remove', { label })}
    />
  );
}
