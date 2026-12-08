import { useEffect, useState } from 'react';
import type { PageRow } from '@/features/workspace/home-pages/use-pages';
import { PageWidgetDialog, type WidgetDraft } from './page-widget-dialog';
import { PageWidgetCard } from './page-widget-card';
import {
  hasSummaryOptions,
  isExpiredWidget,
  isPageFull,
  visibleWidgets,
  widgetName,
} from './page-widget-model';
import { removePageWidget, savePageWidget } from './page-widget-requests';
import { RemoveWidgetDialog } from './remove-widget-dialog';
import { getWidgetUI } from '@/lib/widget-ui';
import { usePageWidgetData, type PageWidget, type PendingWidgets } from './use-page-widget-data';

import { newWidgetDraft } from './new-widget-draft';
export type Options = {
  pageId: number;
  pages: PageRow[];
  /** `rail` stacks the widgets in a narrow column; `strip` spreads them; `grid` fills Summary cells. */
  layout?: 'strip' | 'rail' | 'grid';
  groups?: { name: string; pageId: number | null }[];
  openMonitor?: (id: number, hasService: boolean, isHeartbeat?: boolean) => void;
  /** The Summary draws its own widgets too; other views leave them out. */
  summary?: boolean;
  /** While an editor holds a draft, additions and edits of unsaved widgets go to it. */
  edits?: PendingWidgets & {
    onAdd: (widget: Omit<PageWidget, 'id' | 'position' | 'version'>) => void;
    onUpdate: (widget: PageWidget) => void;
    /** Forgets an unsaved widget, here because it was created on another page. */
    onDiscard: (id: number) => void;
  };
};

/**
 * Everything the widgets of a page need wherever they are drawn: their data, one card each, and
 * the add, edit and remove dialogs.
 */
export function usePageWidgets({
  pageId,
  pages,
  layout = 'strip',
  groups = [],
  openMonitor,
  summary = false,
  edits,
}: Options) {
  const [showHidden, setShowHidden] = useState(false);
  const [visibilityNow, setVisibilityNow] = useState(() => new Date());
  const {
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
  } = usePageWidgetData(pageId, edits);
  const [draft, setDraft] = useState<WidgetDraft | null>(null);
  const [chosen, setChosen] = useState(false);
  const [dragId, setDragId] = useState<number | null>(null);
  /** Insertion slot among the page's widgets (0 = before the first, n = after the last). */
  const [dropAt, setDropAt] = useState<number | null>(null);
  const [removing, setRemoving] = useState<PageWidget | null>(null);
  useEffect(() => {
    if (!widgets.some((widget) => getWidgetUI(widget.type)?.isHidden)) return;
    let timer: number;
    const update = () => {
      window.clearTimeout(timer);
      if (!document.hidden) {
        setVisibilityNow(new Date());
        timer = window.setTimeout(update, 60_000);
      }
    };
    timer = window.setTimeout(update, 60_000);
    document.addEventListener('visibilitychange', update);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', update);
    };
  }, [widgets]);
  const onPage = widgets.filter((item) => item.pageId === pageId);
  const current = visibleWidgets(onPage, summary);
  const hiddenCount = current.filter((item) => isExpiredWidget(item, visibilityNow)).length;
  const full = isPageFull(onPage.length);
  const fullPages = new Set(
    pages
      .filter((page) => isPageFull(widgets.filter((item) => item.pageId === page.id).length))
      .map((page) => page.id),
  );
  const openAdd = () => {
    setChosen(false);
    setDraft(newWidgetDraft(pageId));
  };
  const draggedIndex = current.findIndex((entry) => entry.id === dragId);
  /** A slot next to the dragged card changes nothing, so it gets no marker. */
  const markable = (slot: number) =>
    dragId !== null && dropAt === slot && slot !== draggedIndex && slot !== draggedIndex + 1;
  const endDrag = () => {
    setDragId(null);
    setDropAt(null);
  };
  const dropHere = () => {
    if (dragId !== null && dropAt !== null && draggedIndex >= 0) {
      reorder(
        dragId,
        dropAt > draggedIndex ? dropAt - 1 : dropAt,
        current.map((entry) => entry.id),
      );
    }
    endDrag();
  };
  const isExpired = (item: PageWidget) => isExpiredWidget(item, visibilityNow);
  const edit = (item: PageWidget) => {
    const ui = getWidgetUI(item.type);
    setChosen(true);
    setDraft({
      id: item.id,
      pageId: item.pageId,
      type: item.type,
      name: item.name,
      connectionId: item.connectionId,
      config: ui ? ((item.version === 1 ? ui.parse(item.config) : null) ?? ui.defaultConfig) : {},
      size: item.size,
    });
  };
  /** One card. In the grid the Summary owns the order, so the card neither drags nor reorders. */
  const card = (item: PageWidget, index: number, wide?: boolean) => (
    <PageWidgetCard
      key={item.id}
      {...{
        item,
        connections,
        readings,
        loading,
        pages,
        fullPages,
        layout,
        wide,
        groups,
        openMonitor,
        showHidden,
        visibilityNow,
        dragId,
        setDragId,
        setDropAt,
        endDrag,
        dropHere,
        markable,
        reorder: (id: number, to: number) =>
          reorder(
            id,
            to,
            current.map((entry) => entry.id),
          ),
        setChosen,
        setDraft,
        setRemoving,
        change,
      }}
      index={layout === 'grid' ? 0 : index}
      current={layout === 'grid' ? [item] : current}
    />
  );
  const remove = (item: PageWidget) => void change(() => removePageWidget(item.id));
  const dialogs = (
    <>
      <RemoveWidgetDialog widget={removing} onCancel={() => setRemoving(null)} onConfirm={remove} />
      <PageWidgetDialog
        groups={groups}
        summary={summary}
        present={new Set(onPage.map((item) => item.type))}
        onPickReady={(type) => {
          edits?.onAdd({
            pageId,
            type,
            name: '',
            config: {},
            connectionId: null,
            size: 'normal',
          });
          setDraft(null);
        }}
        draft={draft}
        chosen={chosen}
        connections={connections}
        pages={pages}
        busy={busy}
        error={error}
        onChange={setDraft}
        onChoose={setChosen}
        onClose={() => setDraft(null)}
        onSubmit={() => {
          if (!draft) return;
          const { id, ...rest } = draft;
          const body = { ...rest, config: getWidgetUI(rest.type) ? rest.config : {} };
          // What does not exist yet, on this page, waits for the editor to be saved.
          const unsaved = edits?.add.find((item) => item.id === id);
          if (edits && body.pageId === pageId && (id === null || unsaved)) {
            if (unsaved) edits.onUpdate({ ...unsaved, ...body });
            else edits.onAdd(body);
            setDraft(null);
            return;
          }
          const stored = id !== null && !unsaved;
          void change(() => savePageWidget(stored ? id : null, body)).then((ok) => {
            if (ok && unsaved) edits?.onDiscard(unsaved.id);
            if (ok) setDraft(null);
            return null;
          });
        }}
      />
    </>
  );
  return {
    /** Every widget read, whatever the page and the pending edit. */
    all: saved,
    current,
    loading,
    loadFailed,
    error: draft ? '' : error,
    full,
    openAdd,
    card,
    dialogs,
    isExpired,
    nameOf: widgetName,
    edit,
    /** Whether one of the Summary's own widgets has anything to choose. */
    hasOptions: hasSummaryOptions,
    askRemove: setRemoving,
    hiddenCount,
    showHidden,
    toggleHidden: () => setShowHidden((value) => !value),
    reload,
    dragId,
    setDropAt,
    dropHere,
  };
}
