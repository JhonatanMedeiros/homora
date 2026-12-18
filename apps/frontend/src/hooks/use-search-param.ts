import { useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router';

/**
 * The address the last change asked for. Several parameters change in one click (clearing the
 * filters), and the router's location only catches up on the next render, so each change starts
 * from this one until then.
 */
let pending: { pathname: string; search: string } | null = null;

/**
 * One URL search parameter as state. A change replaces the history entry, so narrowing the view
 * does not fill the Back button, while a link or a reload opens the same view.
 */
export function useSearchParam(name: string): [string | null, (value: string | null) => void] {
  const location = useLocation();
  const navigate = useNavigate();
  const value = new URLSearchParams(location.search).get(name);
  const set = useCallback(
    (next: string | null) => {
      const base =
        pending?.pathname === location.pathname
          ? pending
          : { pathname: location.pathname, search: location.search };
      const search = new URLSearchParams(base.search);
      if (next === null) search.delete(name);
      else search.set(name, next);
      const query = search.toString();
      pending = { pathname: base.pathname, search: query ? `?${query}` : '' };
      queueMicrotask(() => {
        pending = null;
      });
      void navigate(pending, { replace: true });
    },
    [name, location.pathname, location.search, navigate],
  );
  return [value, set];
}
