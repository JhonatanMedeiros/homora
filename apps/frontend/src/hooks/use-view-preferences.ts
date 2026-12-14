import { useCallback, useSyncExternalStore } from 'react';
import { UPTIME_RANGES, type UptimeRange } from '@homora/shared';
import { readStorage, writeStorage } from '@/lib/app-storage';

/**
 * Compact tiles (default), dense rows, full cards, the status grid or the table. Compact is saved
 * as `tiles`: `compact` is a legacy name for list.
 */
export type View = 'tiles' | 'list' | 'cards' | 'grid' | 'table';
export const VIEWS: readonly View[] = ['tiles', 'list', 'cards', 'grid', 'table'];
/** How Home arranges services: by group (default) or by the infrastructure host they run on. */
export type Arrange = 'group' | 'host' | 'map';
const VIEW_KEY = 'homora-density';
const DESCRIPTIONS_KEY = 'homora-descriptions';
const UPTIME_RANGE_KEY = 'homora-uptime-range';
const ARRANGE_KEY = 'homora-arrange';
const COLLAPSE_HEALTHY_KEY = 'homora-collapse-healthy';
const PROBLEMS_FIRST_KEY = 'homora-problems-first';
const WIDGET_RAIL_KEY = 'homora-widget-rail';
const WIDGETS_OPEN_KEY = 'homora-widgets-open';

const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
export const notifyViewPreferences = () => listeners.forEach((listener) => listener());
const notify = notifyViewPreferences;

const read = (key: string): string | null => readStorage(key);
const write = (key: string, value: string) => {
  writeStorage(key, value);
};

/** Reads the saved view; 'comfortable' (older value) maps to cards, an old 'compact' to list, nothing saved to tiles. */
function currentView(): View {
  const saved = read(VIEW_KEY);
  if (saved === null) return 'tiles';
  if (saved === 'comfortable') return 'cards';
  // Anything unknown, such as the old 'compact', reads as the list it used to mean.
  return VIEWS.find((view) => view === saved) ?? 'list';
}
const currentRange = (): UptimeRange =>
  UPTIME_RANGES.find((range) => range === read(UPTIME_RANGE_KEY)) ?? '24h';
const currentArrange = (): Arrange => {
  const saved = read(ARRANGE_KEY);
  return saved === 'host' || saved === 'map' ? saved : 'group';
};
const currentDescriptions = () => read(DESCRIPTIONS_KEY) !== 'hidden';
const currentCollapseHealthy = () => read(COLLAPSE_HEALTHY_KEY) === 'on';
const currentProblemsFirst = () => read(PROBLEMS_FIRST_KEY) === 'on';
/** The widgets sit in a side rail unless the person moved them back above the services. */
const currentWidgetRail = () => read(WIDGET_RAIL_KEY) !== 'off';

const currentWidgetsOpen = () => read(WIDGETS_OPEN_KEY) === 'on';

/** Home view preferences (tiles, list or cards, descriptions, uptime period, group handling), saved in this browser. */
export function useViewPreferences() {
  const view = useSyncExternalStore(subscribe, currentView, () => 'tiles' as View);
  const showDescriptions = useSyncExternalStore(subscribe, currentDescriptions, () => true);
  const arrange = useSyncExternalStore(subscribe, currentArrange, () => 'group' as Arrange);
  const setArrange = useCallback((next: Arrange) => {
    write(ARRANGE_KEY, next);
    notify();
  }, []);
  const uptimeRange = useSyncExternalStore(subscribe, currentRange, () => '24h' as UptimeRange);
  const setUptimeRange = useCallback((next: UptimeRange) => {
    write(UPTIME_RANGE_KEY, next);
    notify();
  }, []);
  const setView = useCallback((next: View) => {
    write(VIEW_KEY, next);
    notify();
  }, []);
  const setShowDescriptions = useCallback((next: boolean) => {
    write(DESCRIPTIONS_KEY, next ? 'visible' : 'hidden');
    notify();
  }, []);
  const collapseHealthy = useSyncExternalStore(subscribe, currentCollapseHealthy, () => false);
  const setCollapseHealthy = useCallback((next: boolean) => {
    write(COLLAPSE_HEALTHY_KEY, next ? 'on' : 'off');
    notify();
  }, []);
  const problemsFirst = useSyncExternalStore(subscribe, currentProblemsFirst, () => false);
  const setProblemsFirst = useCallback((next: boolean) => {
    write(PROBLEMS_FIRST_KEY, next ? 'on' : 'off');
    notify();
  }, []);
  const widgetRail = useSyncExternalStore(subscribe, currentWidgetRail, () => true);
  const setWidgetRail = useCallback((next: boolean) => {
    write(WIDGET_RAIL_KEY, next ? 'on' : 'off');
    notify();
  }, []);
  const widgetsOpen = useSyncExternalStore(subscribe, currentWidgetsOpen, () => false);
  const setWidgetsOpen = useCallback((next: boolean) => {
    write(WIDGETS_OPEN_KEY, next ? 'on' : 'off');
    notify();
  }, []);
  return {
    widgetsOpen,
    setWidgetsOpen,
    view,
    setView,
    widgetRail,
    setWidgetRail,
    collapseHealthy,
    setCollapseHealthy,
    problemsFirst,
    setProblemsFirst,
    arrange,
    setArrange,
    showDescriptions,
    setShowDescriptions,
    uptimeRange,
    setUptimeRange,
  };
}
