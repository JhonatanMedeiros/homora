import type { WidgetState } from '@homora/widgets';
import { useState, useSyncExternalStore } from 'react';
import {
  widgetStats,
  type IntegrationWidget,
  type WidgetStat,
} from '@/features/integrations/connections/index';
import { integrations } from '@homora/contracts';
import { readConnection } from '@/lib/connection-reading';
import { usePolling } from '@/hooks/use-polling';
import { api } from '@/lib/api-client';

export type CardWidgetState = { widget: IntegrationWidget } & (
  | Extract<WidgetState<never>, { status: 'loading' | 'error' | 'invalid' }>
  | { status: 'ready'; stats: WidgetStat[]; data?: unknown; checkedAt?: string; stale?: boolean }
  /** The connection this widget read from no longer exists, so it has nothing to show. */
  | { status: 'unconfigured' }
);

const REFRESH_MS = 60_000;

let version = 0;
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
/** Read the widgets again now, after one of them was changed from a card. */
export function reloadCardWidgets() {
  version += 1;
  for (const listener of listeners) listener();
}

/**
 * Widgets attached to cards, grouped by card. Each connection is queried once per cycle,
 * even if multiple widgets use it; failure of one does not affect others or the rest of the page.
 * While the widget list is loading (or fails), cards are displayed without widgets.
 */
export function useCardWidgets(reloadKey?: unknown): Record<number, CardWidgetState[]> {
  const [byService, setByService] = useState<Record<number, CardWidgetState[]>>({});
  const changes = useSyncExternalStore(subscribe, () => version);

  usePolling(
    async (signal) => {
      let widgets: IntegrationWidget[];
      try {
        const list = await api.request(integrations.widgets, { signal });
        widgets = list.filter((item) => item.serviceId !== null);
      } catch {
        return;
      }
      if (signal.aborted) return;
      const grouped = (states: (widget: IntegrationWidget) => CardWidgetState) => {
        const next: Record<number, CardWidgetState[]> = {};
        for (const widget of widgets)
          (next[widget.serviceId as number] ??= []).push(states(widget));
        return next;
      };
      setByService((current) =>
        grouped((widget) => {
          const known = Object.values(current)
            .flat()
            .find((entry) => entry.widget.id === widget.id);
          return known ? { ...known, widget } : { widget, status: 'loading' };
        }),
      );
      const results = new Map<number, { data: unknown; checkedAt?: string } | null>();
      await Promise.all(
        [...new Set(widgets.map((widget) => widget.integrationId))].map(async (id) => {
          try {
            const reading = await readConnection(id, signal);
            results.set(id, { data: reading.data, checkedAt: reading.checkedAt });
          } catch {
            results.set(id, null);
          }
        }),
      );
      if (signal.aborted) return;
      setByService(
        grouped((widget): CardWidgetState => {
          const result = results.get(widget.integrationId);
          if (!result) return { widget, status: 'error' };
          let stats: ReturnType<typeof widgetStats>;
          try {
            stats = widgetStats(widget.type, result.data);
          } catch {
            return { widget, status: 'error' };
          }
          return stats
            ? { widget, status: 'ready', stats, checkedAt: result.checkedAt }
            : { widget, status: 'invalid' };
        }),
      );
    },
    REFRESH_MS,
    { resetKey: `${String(reloadKey)}:${changes}` },
  );

  return byService;
}
