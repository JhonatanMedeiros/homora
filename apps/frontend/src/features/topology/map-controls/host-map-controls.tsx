import { useEffect, useRef } from 'react';
import { LayoutGrid, Minus, Plus, RotateCcw, Scan, Undo2 } from 'lucide-react';
import { Button } from '@homora/ui/button';
import { HostMapMinimap } from './host-map-minimap';
import { ZOOM, clampZoom, type MapLayout } from '@/features/topology/map-layout/index';
import type { VisibleRect } from '@/features/topology/map-controls/use-host-map-viewport';
import { t } from '@/i18n/index';

type Props = {
  zoom: number;
  setZoom: (update: (zoom: number) => number) => void;
  fit: () => void;
  reset: () => void;
  layout: MapLayout;
  visible: VisibleRect | null;
  problemIds: ReadonlySet<string>;
  onPan: (x: number, y: number) => void;
  /** Undo and automatic layout for a map the user can arrange; absent when it cannot be. */
  arrangement?: {
    arranged: boolean;
    canUndo: boolean;
    undo: () => void;
    reset: () => void;
  };
};

/** Zoom, Fit and Reset in the floating bar, and the minimap in the bottom-left corner. */
export function HostMapControls({
  zoom,
  setZoom,
  fit,
  reset,
  layout,
  visible,
  problemIds,
  onPan,
  arrangement,
}: Props) {
  const actions = useRef({ setZoom, fit, reset });
  useEffect(() => {
    actions.current = { setZoom, fit, reset };
  });
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target;
      if (
        target instanceof HTMLElement &&
        target.closest('input, textarea, select, [contenteditable="true"], [role="dialog"]')
      )
        return;
      if (event.key === '+' || event.key === '=') {
        event.preventDefault();
        actions.current.setZoom((z) => clampZoom(z + ZOOM.step));
      } else if (event.key === '-') {
        event.preventDefault();
        actions.current.setZoom((z) => clampZoom(z - ZOOM.step));
      } else if (event.key === '0') {
        event.preventDefault();
        actions.current.reset();
      } else if (event.key.toLowerCase() === 'f') {
        event.preventDefault();
        actions.current.fit();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <>
      <HostMapMinimap
        layout={layout}
        visible={visible}
        problemIds={problemIds}
        onPan={onPan}
        className="absolute bottom-4 left-4 z-10 hidden md:block"
      />
      <div
        role="group"
        aria-label={t('map.controls')}
        className="absolute bottom-4 left-1/2 z-10 flex max-w-[calc(100%-2rem)] -translate-x-1/2 flex-wrap items-center gap-1 rounded-xl border bg-card p-1.5"
      >
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={t('map.zoomOut')}
          aria-keyshortcuts="-"
          title={`${t('map.zoomOut')} (-)`}
          disabled={zoom <= ZOOM.min}
          onClick={() => setZoom((z) => clampZoom(z - ZOOM.step))}
        >
          <Minus />
        </Button>
        <span
          role="status"
          className="min-w-14 px-1 text-center font-mono text-xs tabular-nums text-muted-foreground"
        >
          {t('map.zoomLevel', { percent: Math.round(zoom * 100) })}
        </span>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={t('map.zoomIn')}
          aria-keyshortcuts="+"
          title={`${t('map.zoomIn')} (+)`}
          disabled={zoom >= ZOOM.max}
          onClick={() => setZoom((z) => clampZoom(z + ZOOM.step))}
        >
          <Plus />
        </Button>
        <span aria-hidden="true" className="mx-0.5 h-4 w-px bg-border" />
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-keyshortcuts="f"
          title={`${t('map.fit')} (F)`}
          onClick={fit}
        >
          <Scan data-icon="inline-start" />
          {t('map.fit')}
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-keyshortcuts="0"
          title={`${t('map.reset')} (0)`}
          onClick={reset}
        >
          <RotateCcw data-icon="inline-start" />
          {t('map.reset')}
        </Button>
        {arrangement && (
          <>
            <span aria-hidden="true" className="mx-0.5 h-4 w-px bg-border" />
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={!arrangement.arranged}
              onClick={arrangement.reset}
            >
              <LayoutGrid data-icon="inline-start" />
              {t('map.autoArrange')}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={!arrangement.canUndo}
              aria-keyshortcuts="Control+Z Meta+Z"
              onClick={arrangement.undo}
            >
              <Undo2 data-icon="inline-start" />
              {t('map.undoMove')}
            </Button>
          </>
        )}
      </div>
    </>
  );
}
