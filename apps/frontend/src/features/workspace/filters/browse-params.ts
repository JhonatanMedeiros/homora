import { matchPath } from 'react-router';

/** The URL parameters that narrow what the browse views show. */
export const BROWSE_PARAMS = ['page', 'status', 'favorites', 'node', 'tag'] as const;

/** The views that show the cards, and the card form drawn over the Services view. */
const BROWSE_PATHS = new Set(['/', '/services', '/maintenance', '/manage/services/new']);

export const isBrowsePath = (pathname: string) =>
  BROWSE_PATHS.has(pathname) || matchPath('/manage/services/:id/edit', pathname) !== null;

/** Only the browse parameters of `search`, ready to carry to another browse view. */
export function browseSearch(search: string) {
  const from = new URLSearchParams(search);
  const kept = new URLSearchParams();
  for (const name of BROWSE_PARAMS) {
    const value = from.get(name);
    if (value !== null) kept.set(name, value);
  }
  const query = kept.toString();
  return query ? `?${query}` : '';
}
