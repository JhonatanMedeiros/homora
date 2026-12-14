import { useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { browseSearch, isBrowsePath } from '@/features/workspace/browse-params';
import { rememberPlace, TV_PATH } from '@/lib/tv-route';

/** Moves within the shell; a browse view opens with the filters of the one before it. */
export function useShellNavigation() {
  const routerNavigate = useNavigate();
  const location = useLocation();
  // The filters of the last browse view, for coming back to it from another section.
  const lastBrowse = useRef('');
  const browsing = isBrowsePath(location.pathname);
  // Where leaving TV Mode goes back to.
  useEffect(() => rememberPlace(`${location.pathname}${location.search}`), [location]);
  useEffect(() => {
    if (browsing) lastBrowse.current = browseSearch(location.search);
  }, [browsing, location.search]);
  const navigate = (path: string, replace = false, state?: unknown) => {
    const [pathname, query] = path.split('?');
    const carried = browsing ? browseSearch(location.search) : lastBrowse.current;
    const search =
      query === undefined && isBrowsePath(pathname) ? carried : query ? `?${query}` : '';
    routerNavigate({ pathname, search }, { replace, state });
  };
  const openTv = () => void routerNavigate(TV_PATH);
  return { navigate, routerNavigate, openTv };
}
