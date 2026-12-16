import { useMemo, useState } from 'react';
import {
  Activity,
  CalendarClock,
  Clock,
  LayoutDashboard,
  LayoutGrid,
  Plug,
  Rss,
  Shapes,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import { integrationDefinition, resolveWidget } from '@homora/integrations';
import type { WidgetCategory, WidgetUI } from '@homora/widgets/ui';
import { listWidgetUI } from '@/lib/widget-ui';
import type { Connection } from '@/features/integrations/connections/index';
import { t, tOr } from '@/i18n/index';

import { ConnectionLogo, GalleryOption } from './widget-gallery-options';
import { RecentEntry, readRecentWidgets, recordRecentWidget } from '../recent-widgets';
export type CategoryKey = WidgetCategory | 'other';
export type FilterTab = 'all' | 'recent' | 'connections' | CategoryKey;

export const CATEGORY_ORDER: readonly CategoryKey[] = [
  'overview',
  'time',
  'monitoring',
  'feeds',
  'utilities',
  'other',
];

export const CATEGORY_LABEL_KEYS = {
  overview: 'pageWidgets.categoryOverview',
  time: 'pageWidgets.categoryTime',
  monitoring: 'pageWidgets.categoryMonitoring',
  feeds: 'pageWidgets.categoryFeeds',
  utilities: 'pageWidgets.categoryUtilities',
  other: 'pageWidgets.categoryOther',
} as const satisfies Record<CategoryKey, Parameters<typeof t>[0]>;

export const CATEGORY_ICONS: Record<FilterTab, LucideIcon> = {
  all: LayoutGrid,
  overview: LayoutDashboard,
  recent: Clock,
  connections: Plug,
  time: CalendarClock,
  monitoring: Activity,
  feeds: Rss,
  utilities: Wrench,
  other: Shapes,
};

export function widgetMatchesQuery(entry: WidgetUI, needle: string): boolean {
  if (!needle) return true;
  if (tOr(entry.name, entry.name).toLowerCase().includes(needle)) return true;
  if (tOr(entry.description, entry.description).toLowerCase().includes(needle)) return true;
  return entry.keywords?.some((kw) => kw.toLowerCase().includes(needle)) ?? false;
}

export function connectionMatchesQuery(connection: Connection, needle: string): boolean {
  if (!needle) return true;
  return (
    connection.name.toLowerCase().includes(needle) || connection.type.toLowerCase().includes(needle)
  );
}

export type Props = {
  /** Offer the widgets only the Summary draws. */
  summary?: boolean;
  /** Types already on the page, which the gallery says. */
  present?: Set<string>;
  connections: Connection[];
  onPick: (connection: Connection | null, type: string) => void;
};

/** The state and actions of WidgetGallery. */
export function useWidgetGallery({ summary = false, present, connections, onPick }: Props) {
  const [query, setQuery] = useState('');
  const [activeTab, setActiveTab] = useState<FilterTab>('all');
  const [recentRaw, setRecentRaw] = useState<RecentEntry[]>(() => readRecentWidgets());

  const allLocal = useMemo(
    () => listWidgetUI().filter(([type]) => summary || !resolveWidget(type)?.summaryOnly),
    [summary],
  );
  const needle = query.trim().toLowerCase();
  const isSearching = needle.length > 0;

  const localByType = useMemo(() => new Map(allLocal), [allLocal]);
  const connectionById = useMemo(
    () => new Map(connections.map((connection) => [connection.id, connection])),
    [connections],
  );

  const recentItems = useMemo(() => {
    const resolved: (
      | { kind: 'local'; type: string; entry: WidgetUI }
      | { kind: 'connection'; connection: Connection }
    )[] = [];
    for (const item of recentRaw) {
      if (item.kind === 'local') {
        const entry = localByType.get(item.type);
        if (entry) resolved.push({ kind: 'local', type: item.type, entry });
      } else {
        const connection = connectionById.get(item.id);
        if (connection) resolved.push({ kind: 'connection', connection });
      }
    }
    return resolved;
  }, [recentRaw, localByType, connectionById]);

  const categoryCounts = useMemo(() => {
    const counts = new Map<CategoryKey, number>();
    for (const [, entry] of allLocal) {
      const category: CategoryKey = entry.category ?? 'other';
      counts.set(category, (counts.get(category) ?? 0) + 1);
    }
    return counts;
  }, [allLocal]);

  const categories = useMemo(() => {
    const items: { key: FilterTab; label: string; count: number }[] = [
      {
        key: 'all',
        label: t('pageWidgets.categoryAll'),
        count: allLocal.length + connections.length,
      },
    ];
    if (recentItems.length > 0) {
      items.push({
        key: 'recent',
        label: t('pageWidgets.categoryRecent'),
        count: recentItems.length,
      });
    }
    for (const category of CATEGORY_ORDER) {
      const count = categoryCounts.get(category) ?? 0;
      if (count > 0) {
        items.push({
          key: category,
          label: t(CATEGORY_LABEL_KEYS[category]),
          count,
        });
      }
    }
    if (connections.length > 0) {
      items.push({
        key: 'connections',
        label: t('pageWidgets.groupConnections'),
        count: connections.length,
      });
    }
    return items;
  }, [allLocal.length, connections.length, recentItems.length, categoryCounts]);

  const visibleLocal = useMemo(() => {
    return allLocal.filter(([, entry]) => {
      if (!widgetMatchesQuery(entry, needle)) return false;
      if (isSearching || activeTab === 'all') return true;
      if (activeTab === 'connections' || activeTab === 'recent') return false;
      return (entry.category ?? 'other') === activeTab;
    });
  }, [allLocal, needle, isSearching, activeTab]);

  const visibleConnections = useMemo(() => {
    return connections.filter((connection) => {
      if (!connectionMatchesQuery(connection, needle)) return false;
      if (isSearching || activeTab === 'all' || activeTab === 'connections') return true;
      return false;
    });
  }, [connections, needle, isSearching, activeTab]);

  const showRecentOnly = !isSearching && activeTab === 'recent';

  const handlePickLocal = (type: string) => {
    // The Summary's own are one tap away in their category already.
    if (!resolveWidget(type)?.summaryOnly) {
      recordRecentWidget({ kind: 'local', type });
      setRecentRaw(readRecentWidgets());
    }
    onPick(null, type);
  };

  const handlePickConnection = (connection: Connection) => {
    const next: RecentEntry = { kind: 'connection', id: connection.id };
    recordRecentWidget(next);
    setRecentRaw(readRecentWidgets());
    onPick(connection, connection.type);
  };

  const handleSearchKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Enter') return;
    const totalMatches = visibleLocal.length + visibleConnections.length;
    if (totalMatches !== 1) return;
    event.preventDefault();
    if (visibleLocal.length === 1) {
      handlePickLocal(visibleLocal[0][0]);
    } else if (visibleConnections.length === 1) {
      handlePickConnection(visibleConnections[0]);
    }
  };

  const renderLocalOption = (type: string, option: WidgetUI) => {
    const Gallery = option.Gallery;
    const supportsWide = resolveWidget(type)?.sizes?.includes('wide') ?? false;
    const isAdded = Boolean(present?.has(type));
    return (
      <GalleryOption
        key={type}
        title={tOr(option.name, option.name)}
        description={tOr(option.description, option.description)}
        needle={needle}
        added={isAdded}
        meta={isSearching ? t(CATEGORY_LABEL_KEYS[option.category ?? 'other']) : undefined}
        badge={
          isAdded
            ? t('pageWidgets.onPageBadge')
            : supportsWide
              ? t('pageWidgets.wideBadge')
              : undefined
        }
        onPick={() => handlePickLocal(type)}
      >
        <Gallery />
      </GalleryOption>
    );
  };

  const renderConnectionOption = (connection: Connection) => {
    const service = integrationDefinition(connection.type)?.label;
    return (
      <GalleryOption
        key={`conn-${connection.id}`}
        title={connection.name}
        description={
          service
            ? t('pageWidgets.connectionDescService', { service })
            : t('pageWidgets.connectionDesc')
        }
        needle={needle}
        meta={isSearching ? t('pageWidgets.groupConnections') : undefined}
        onPick={() => handlePickConnection(connection)}
      >
        <ConnectionLogo type={connection.type} />
      </GalleryOption>
    );
  };

  const hasResults = showRecentOnly
    ? recentItems.length > 0
    : visibleLocal.length > 0 || visibleConnections.length > 0;

  return {
    query,
    setQuery,
    activeTab,
    setActiveTab,
    isSearching,
    recentItems,
    categories,
    visibleLocal,
    visibleConnections,
    showRecentOnly,
    handleSearchKeyDown,
    renderLocalOption,
    renderConnectionOption,
    hasResults,
  };
}
