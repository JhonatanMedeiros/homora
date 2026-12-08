import { useEffect, useRef, type RefObject } from 'react';
import { PANEL_WIDTH } from './host-map-selection-panel';
import type { HostMapSelection } from './use-host-map-diagram';
import type { useHostMapViewport } from './use-host-map-viewport';

type Viewport = ReturnType<typeof useHostMapViewport>;

/** What the full-window map does to the page: locks its scroll, reveals the selection, owns "/". */
export function useHostMapWindow({
  fullscreen,
  search,
  selection,
  layout,
  reveal,
}: {
  fullscreen: boolean;
  search: RefObject<HTMLInputElement | null>;
  selection: HostMapSelection;
  layout: Parameters<typeof useHostMapViewport>[0];
  reveal: Viewport['reveal'];
}) {
  // The map takes the whole window, so the page behind it must not scroll.
  useEffect(() => {
    if (!fullscreen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [fullscreen]);

  const layoutRef = useRef(layout);
  const revealRef = useRef(reveal);
  useEffect(() => {
    layoutRef.current = layout;
    revealRef.current = reveal;
  });
  // Bring the selected tile out from under the docked panel. Later layout edits must not pan again.
  useEffect(() => {
    if (!selection) return;
    const containers = layoutRef.current.containers;
    const revealAtSelection = revealRef.current;
    const rect =
      selection.kind === 'service'
        ? containers
            .flatMap((c) => [...c.guests.flatMap((g) => g.services), ...c.services])
            .find((item) => item.service.id === selection.id)
        : containers.flatMap((c) => c.guests).find((g) => g.group.key === selection.key);
    if (rect) revealAtSelection(rect, window.innerWidth >= 1280 ? PANEL_WIDTH : 0);
  }, [selection]);

  // "/" jumps to the search, like the rest of the app, unless a field already has the keys.
  useEffect(() => {
    if (!fullscreen) return;
    const onKey = (event: KeyboardEvent) => {
      const target = event.target instanceof Element ? event.target : null;
      if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey) return;
      if (target?.closest('input, textarea, select, [contenteditable="true"]')) return;
      event.preventDefault();
      search.current?.focus();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [fullscreen, search]);
}
