import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import type { SummaryDesktopItem } from '@homora/shared';
import { resize, step, type LayoutWidget } from '@/features/workspace/summary/model';
import { t } from '@/i18n';

export type GridEntry = {
  id: number;
  type: string;
  title: string;
  node: ReactNode;
  /** The most rows the widget needs right now. */
  rows?: number;
  /** Takes the room its content needs; the saved height is then the least it takes. */
  fit?: boolean;
  /** Menu actions while arranging. */
  onEdit?: () => void;
  onRemove: () => void;
};

export type WideProps = {
  entries: GridEntry[];
  items: SummaryDesktopItem[];
  widgets: LayoutWidget[];
  editing: boolean;
  onChange: (items: SummaryDesktopItem[]) => void;
};

/**
 * The Summary on larger screens: twelve columns, widgets flowing in reading order and filling the
 * holes. Arranging is a mode; a pointer can drag, and every move is also in the widget's menu.
 */

/** The state and actions of SummaryGrid. */
export function useSummaryGrid({ entries, items, widgets, editing, onChange }: WideProps) {
  const [dragId, setDragId] = useState<number | null>(null);
  const [overId, setOverId] = useState<number | null>(null);
  const [message, setMessage] = useState('');
  const stopResize = useRef<(() => void) | null>(null);
  useEffect(() => () => stopResize.current?.(), []);
  const byId = new Map(items.map((item) => [item.widgetId, item]));
  const shown = new Set(entries.map((entry) => entry.id));
  const visible = items.filter((item) => shown.has(item.widgetId));

  const announceMove = (next: SummaryDesktopItem[], id: number, title: string) => {
    const order = next.filter((item) => shown.has(item.widgetId));
    setMessage(
      t('summarygrid.moved', {
        name: title,
        position: order.findIndex((item) => item.widgetId === id) + 1,
        total: order.length,
      }),
    );
  };
  const move = (id: number, title: string, delta: -1 | 1) => {
    const next = step(items, id, delta, (item) => shown.has(item.widgetId));
    onChange(next);
    announceMove(next, id, title);
  };
  const remove = (entry: GridEntry) => {
    entry.onRemove();
    setMessage(t('summarygrid.removed', { name: entry.title }));
  };
  const size = (id: number, title: string, width: number, height: number) => {
    const next = resize(items, id, { width, height }, widgets);
    const item = next.find((entry) => entry.widgetId === id)!;
    onChange(next);
    setMessage(t('summarygrid.resized', { name: title, width: item.width, height: item.height }));
  };

  /** Dragging the corner changes the size by whole columns and rows. */
  const startResize = (event: ReactPointerEvent<HTMLElement>, item: SummaryDesktopItem) => {
    const cell = event.currentTarget.closest<HTMLElement>('[data-widget]');
    if (!cell || event.button !== 0) return;
    event.preventDefault();
    const box = cell.getBoundingClientRect();
    const start = { x: event.clientX, y: event.clientY };
    const column = box.width / item.width || 1;
    const row = box.height / item.height || 1;
    const id = item.widgetId;
    let last = items;
    const onMove = (pointer: PointerEvent) => {
      const next = resize(
        last,
        id,
        {
          width: item.width + (pointer.clientX - start.x) / column,
          height: item.height + (pointer.clientY - start.y) / row,
        },
        widgets,
      );
      if (next.some((entry, index) => entry !== last[index])) {
        last = next;
        onChange(next);
      }
    };
    const end = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
      stopResize.current = null;
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
    stopResize.current = end;
  };

  return {
    entries,
    items,
    widgets,
    editing,
    onChange,
    dragId,
    setDragId,
    overId,
    setOverId,
    message,
    stopResize,
    byId,
    visible,
    announceMove,
    move,
    remove,
    size,
    startResize,
  };
}
