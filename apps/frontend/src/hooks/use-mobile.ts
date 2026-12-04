import * as React from 'react';

const MOBILE_BREAKPOINT = 768;
const MOBILE_QUERY = `(max-width: ${MOBILE_BREAKPOINT - 1}px)`;

function subscribe(onChange: () => void) {
  const media = window.matchMedia(MOBILE_QUERY);
  media.addEventListener('change', onChange);
  return () => media.removeEventListener('change', onChange);
}

const isMobileWidth = () => window.innerWidth < MOBILE_BREAKPOINT;

/** The browser width. A server render uses the wide layout until the window exists. */
export function useIsMobile() {
  return React.useSyncExternalStore(subscribe, isMobileWidth, () => false);
}
