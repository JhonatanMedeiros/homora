import { getWidget } from '@homora/widgets/registry';
import { useCallback, useMemo, useRef, useState } from 'react';
import { integrations, pageWidgets, type PageWidget } from '@homora/contracts';
import { widgetStats } from '@/features/connections/connection-model';
import { readConnection } from '@/features/connections/connection-reading';
import type { CardWidgetState } from './use-card-widgets';
import { t } from '@/i18n';
import { getWidgetUI } from './widget-ui-registry';
import { usePolling } from '@/hooks/use-polling';
import { api } from '@/lib/api-client';
import { fetchApi, setApiData, useApiQuery } from '@/lib/server-state';

export type { PageWidget };
const none: never[] = [];

/** Widgets to add and remove that an editor has not saved yet. */
export type PendingWidgets = { add: PageWidget[]; remove: number[] };

export function usePageWidgetData(pageId: number, pending?: PendingWidgets) {
  const widgetQuery = useApiQuery(pageWidgets.list);
  const connectionQuery = useApiQuery(integrations.connections);
  const saved: PageWidget[] = widgetQuery.data ?? none;
  const connections = connectionQuery.data ?? none;
  const add = pending?.add;
  const remove = pending?.remove;
  /** The widgets as they will be once the pending edit is saved. */
  const widgets = useMemo(
    () =>
      add || remove
        ? [...saved.filter((item) => !remove?.includes(item.id)), ...(add ?? [])]
        : saved,
    [saved, add, remove],
  );
  const [readings, setReadings] = useState<Record<number, CardWidgetState>>({});
  /** Last good reading of each widget, so a failing connection shows old data marked as such. */
  const lastGood = useRef<Record<number, CardWidgetState & { status: 'ready' }>>({});
  const [writeError, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const loading = widgetQuery.isPending || connectionQuery.isPending;
  /** The widgets of the page could not be read, so what is shown may be missing some. */
  const loadFailed = widgetQuery.isError || connectionQuery.isError;
  const error = writeError || (loadFailed ? t('pageWidgets.loadFailed') : '');
  /** Reads the widgets again; rejects when they could not be read. */
  const reload = useCallback(async () => {
    await fetchApi(pageWidgets.list);
  }, []);
  const setWidgets = (update: (rows: PageWidget[]) => PageWidget[]) =>
    setApiData(pageWidgets.list, undefined, (rows) => update(rows ?? []));
  // A write reads the connections again even when the widget list it returns is unchanged.
  const [written, setWritten] = useState(0);
  const connectedPollKey = useMemo(
    () => ({ widgets, connections, written }),
    [widgets, connections, written],
  );
  usePolling(
    async (signal) => {
      const connected = widgets.filter(
        (widget) => widget.connectionId !== null && widget.version === 1,
      );
      const results = new Map<string, unknown>();
      await Promise.all(
        [
          ...new Set(
            connected.map(
              (widget) =>
                `${widget.connectionId}:${getWidget(widget.type)?.connectionData ?? 'data'}`,
            ),
          ),
        ].map(async (key) => {
          const [id, endpoint] = key.split(':');
          try {
            const reading = await readConnection(
              Number(id),
              signal,
              endpoint === 'resources' ? 'resources' : 'data',
            );
            results.set(key, reading.data);
          } catch {
            results.set(key, null);
          }
        }),
      );
      if (signal.aborted) return;
      const next: Record<number, CardWidgetState> = {};
      for (const item of connected) {
        const widget = {
          id: item.id,
          integrationId: item.connectionId!,
          type: item.type,
          name:
            item.name ||
            connections.find((connection) => connection.id === item.connectionId)?.name ||
            item.type,
          serviceId: null,
        };
        const data = results.get(
          `${item.connectionId}:${getWidget(item.type)?.connectionData ?? 'data'}`,
        );
        let stats: ReturnType<typeof widgetStats> = null;
        try {
          if (data) stats = widgetStats(item.type, data);
        } catch {
          /* Isolate a broken presentation. */
        }
        const cached = lastGood.current[item.id];
        const good = cached?.widget.integrationId === item.connectionId ? cached : undefined;
        if (data && (stats || getWidgetUI(item.type))) {
          const fresh = {
            widget,
            status: 'ready' as const,
            stats: stats ?? [],
            data,
            checkedAt: new Date().toISOString(),
          };
          lastGood.current[item.id] = fresh;
          next[item.id] = fresh;
        } else if (!data && good && !getWidget(item.type)?.connectionData) {
          next[item.id] = { ...good, widget, stale: true };
        } else {
          next[item.id] = data ? { widget, status: 'invalid' } : { widget, status: 'error' };
        }
      }
      setReadings(next);
    },
    60_000,
    { resetKey: connectedPollKey },
  );
  const current = widgets.filter((item) => item.pageId === pageId);
  /** Runs one write, then reads the widgets again; false when it failed. */
  async function change(write: () => Promise<unknown>) {
    if (busy) return false;
    setBusy(true);
    try {
      await write();
      await reload();
      setWritten((value) => value + 1);
      setError('');
      return true;
    } catch {
      setError(t('pageWidgets.failed'));
      return false;
    } finally {
      setBusy(false);
    }
  }
  /** Moves a widget among the ones a view lists; the others of the page keep their places. */
  const reorder = (id: number, to: number, listed = current.map((entry) => entry.id)) => {
    const moved = [...listed];
    const from = moved.indexOf(id);
    if (from < 0 || to < 0 || to >= moved.length || from === to) return;
    moved.splice(to, 0, ...moved.splice(from, 1));
    let next = 0;
    const ids = current.map((entry) => (listed.includes(entry.id) ? moved[next++]! : entry.id));
    // Show the new order at once; the request below reloads the stored one.
    setWidgets((rows) => {
      const slots = rows.flatMap((row, i) => (row.pageId === pageId ? [i] : []));
      const next = [...rows];
      ids.forEach((widgetId, i) => {
        next[slots[i]!] = rows.find((row) => row.id === widgetId)!;
      });
      return next;
    });
    void change(() => api.request(pageWidgets.order, { body: { pageId, ids } })).then((ok) => {
      if (!ok) void reload();
    });
  };
  return {
    saved,
    widgets,
    connections,
    readings,
    error,
    busy,
    loading,
    loadFailed,
    change,
    reorder,
    reload,
  };
}
