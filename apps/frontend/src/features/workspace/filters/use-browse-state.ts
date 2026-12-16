import { useCallback, useState, type Dispatch, type SetStateAction } from 'react';
import { useSearchParam } from '@/hooks/use-search-param';
import {
  STATUS_FILTERS,
  type StatusFilter,
} from '@/features/workspace/filters/status-filter-model';

export type NodeFilter = { connectionId: number; node: string } | null;

const resolve = <T>(next: SetStateAction<T>, current: T) =>
  typeof next === 'function' ? (next as (value: T) => T)(current) : next;

/** `node=<connection id>:<node name>`; anything else names no node. */
function parseNode(value: string | null): NodeFilter {
  const match = value?.match(/^([1-9]\d*):(.+)$/su);
  return match ? { connectionId: Number(match[1]), node: match[2] } : null;
}

/**
 * What the Home sidebar narrows the Services view to. The status, the favorites and the node live
 * in the URL, so a link or a reload opens the same view; the shell carries them between the views.
 * The group is chosen on one page and is not kept.
 */
export function useBrowseState(activePageId: number) {
  const [status, setStatus] = useSearchParam('status');
  const [favorites, setFavorites] = useSearchParam('favorites');
  const [node, setNode] = useSearchParam('node');
  const statusFilter = STATUS_FILTERS.find((item) => item === status) ?? 'all';
  const favoritesOnly = favorites === '1';
  const nodeFilter = parseNode(node);
  const setStatusFilter: Dispatch<SetStateAction<StatusFilter>> = (next) => {
    const value = resolve(next, statusFilter);
    setStatus(value === 'all' ? null : value);
  };
  const setFavoritesOnly: Dispatch<SetStateAction<boolean>> = (next) =>
    setFavorites(resolve(next, favoritesOnly) ? '1' : null);
  const setNodeFilter: Dispatch<SetStateAction<NodeFilter>> = (next) => {
    const value = resolve(next, nodeFilter);
    setNode(value ? `${value.connectionId}:${value.node}` : null);
  };
  // A group belongs to a page: switching pages shows every group again.
  const [selectedState, setSelectedState] = useState<{ pageId: number; category: string | null }>({
    pageId: activePageId,
    category: null,
  });
  const selected = selectedState.pageId === activePageId ? selectedState.category : null;
  const setSelected: Dispatch<SetStateAction<string | null>> = useCallback(
    (value) =>
      setSelectedState((previous) => ({
        pageId: activePageId,
        category:
          typeof value === 'function'
            ? value(previous.pageId === activePageId ? previous.category : null)
            : value,
      })),
    [activePageId],
  );
  return {
    statusFilter,
    setStatusFilter,
    favoritesOnly,
    setFavoritesOnly,
    nodeFilter,
    setNodeFilter,
    selected,
    setSelected,
  };
}

export type BrowseState = ReturnType<typeof useBrowseState>;
