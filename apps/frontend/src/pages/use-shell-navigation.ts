import { useEffect, useLayoutEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { browseSearch, isBrowsePath } from '@/features/workspace/filters/index';
import {
  discardToolSession,
  isToolDirty,
  noteShellMounted,
} from '@/features/workspace/toolbox/tool-session';
import { t } from '@/i18n';
import { rememberPlace, TV_PATH } from '@/lib/tv-route';
import { discardUnsavedWork, unsavedWork } from '@/lib/unsaved-work';

const hasUnsaved = () => isToolDirty() || unsavedWork() !== null;

/** True when there is nothing to lose, or the person agrees to drop the current edit. */
function acceptToolLeave(): boolean {
  const warning = isToolDirty() ? t('tools.discardWarning') : unsavedWork()?.warning();
  return warning === undefined || window.confirm(warning);
}

function discardEdits() {
  discardToolSession();
  discardUnsavedWork();
}

/** Sign-out asks first. The shell unmount drops the draft even if a warning was already open. */
export function requestToolLogout(logout: () => void) {
  if (!acceptToolLeave()) return;
  logout();
}

/** Moves within the shell; a browse view opens with the filters of the one before it. */
export function useShellNavigation() {
  const routerNavigate = useNavigate();
  const location = useLocation();
  // The filters of the last browse view, for coming back to it from another section.
  const lastBrowse = useRef('');
  const previous = useRef(location);
  const reverting = useRef(false);
  const browsing = isBrowsePath(location.pathname);

  useEffect(() => noteShellMounted(), []);
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (!hasUnsaved()) return;
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, []);

  // Link clicks and Back/Forward do not pass through `navigate`. Put the previous place back when
  // the person cancels, before the browser paints the destination.
  useLayoutEffect(() => {
    const from = previous.current;
    const same =
      from.pathname === location.pathname &&
      from.search === location.search &&
      from.hash === location.hash;
    if (same) return;
    if (reverting.current) {
      reverting.current = false;
      previous.current = location;
      return;
    }
    if (!hasUnsaved()) {
      previous.current = location;
      return;
    }
    if (acceptToolLeave()) {
      discardEdits();
      previous.current = location;
      return;
    }
    reverting.current = true;
    void routerNavigate(
      { pathname: from.pathname, search: from.search, hash: from.hash },
      { replace: true, state: from.state },
    );
  }, [location, routerNavigate]);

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
    const same = pathname === location.pathname && search === location.search;
    if (!same) {
      if (!acceptToolLeave()) return;
      discardEdits();
    }
    void routerNavigate({ pathname, search }, { replace, state });
  };
  const openTv = () => void routerNavigate(TV_PATH);
  return { navigate, routerNavigate, openTv };
}
