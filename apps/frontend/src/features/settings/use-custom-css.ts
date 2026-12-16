import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { CUSTOM_CSS_PATH, CUSTOM_CSS_PROBLEMS, type CustomCssProblem } from '@homora/shared';
import { appearance as appearanceRoutes, type CustomCss } from '@homora/contracts';
import { isRecord } from '@homora/utils';
import { api, ApiError, apiErrorText } from '@/lib/api-client';

export type CustomCssState = {
  css: string;
  enabled: boolean;
  bytes: number;
  version: string;
  loaded: boolean;
  failed: boolean;
};

const SAFE_KEY = 'homora-safe-css';
const LINK_ID = 'homora-custom-css';

/**
 * Safe mode: `?safe=1` on any address loads Homora without custom CSS in this tab. It is kept
 * for the tab (session storage) because the address query is lost when the app navigates.
 */
function readSafe(): boolean {
  try {
    if (new URLSearchParams(window.location.search).get('safe') === '1') {
      sessionStorage.setItem(SAFE_KEY, '1');
      return true;
    }
    return sessionStorage.getItem(SAFE_KEY) === '1';
  } catch {
    return new URLSearchParams(window.location.search).get('safe') === '1';
  }
}

let safe = readSafe();
let state: CustomCssState = {
  css: '',
  enabled: false,
  bytes: 0,
  version: '',
  loaded: false,
  failed: false,
};
let loading = false;
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
const snapshot = () => ({ ...state, safe });
let cached = snapshot();
const getSnapshot = () => cached;

/** Adds or removes the same-origin stylesheet link; it is the only way the CSS reaches the page. */
function syncLink() {
  const existing = document.querySelector(`#${LINK_ID}`);
  if (!state.enabled || safe) {
    existing?.remove();
    return;
  }
  const href = `${CUSTOM_CSS_PATH}?v=${state.version}`;
  if (existing instanceof HTMLLinkElement) {
    if (existing.getAttribute('href') !== href) existing.setAttribute('href', href);
    return;
  }
  const link = document.createElement('link');
  link.id = LINK_ID;
  link.rel = 'stylesheet';
  link.setAttribute('href', href);
  // Last in <head>, so it wins over the application's own rules of equal weight.
  document.head.append(link);
}

function publish(next: Partial<CustomCssState>) {
  state = { ...state, ...next };
  cached = snapshot();
  syncLink();
  listeners.forEach((listener) => listener());
}

const parse = (body: CustomCss): Partial<CustomCssState> | null => {
  const { css, enabled, bytes, version } = body;
  if (
    typeof css !== 'string' ||
    typeof enabled !== 'boolean' ||
    typeof bytes !== 'number' ||
    typeof version !== 'string'
  )
    return null;
  return { css, enabled, bytes, version };
};

async function load() {
  if (loading || state.loaded) return;
  loading = true;
  try {
    const parsed = parse(await api.request(appearanceRoutes.customCss));
    if (!parsed) throw new Error();
    publish({ ...parsed, loaded: true, failed: false });
  } catch {
    publish({ loaded: true, failed: true });
  } finally {
    loading = false;
  }
}

export type CustomCssResult =
  | { ok: true }
  | { ok: false; message: string; problem?: CustomCssProblem };

async function send(payload: { css?: string; enabled?: boolean }): Promise<CustomCssResult> {
  try {
    const parsed = parse(await api.request(appearanceRoutes.setCustomCss, { body: payload }));
    if (!parsed) return { ok: false, message: '' };
    publish({ ...parsed, failed: false });
    return { ok: true };
  } catch (error) {
    // A refused stylesheet says where it fails next to its code.
    const body = error instanceof ApiError ? error.body : undefined;
    return {
      ok: false,
      message: apiErrorText(error, ''),
      problem: CUSTOM_CSS_PROBLEMS.find((problem) => isRecord(body) && body.problem === problem),
    };
  }
}

/** Leaves safe mode for this tab: the stylesheet is loaded again, if it is on. */
export function leaveSafeMode() {
  try {
    sessionStorage.removeItem(SAFE_KEY);
  } catch {
    /* Nothing was stored. */
  }
  safe = false;
  const url = new URL(window.location.href);
  if (url.searchParams.has('safe')) {
    url.searchParams.delete('safe');
    window.history.replaceState(window.history.state, '', url);
  }
  publish({});
}

/** Test helper. */
export function resetCustomCssStore(options: { safe?: boolean } = {}) {
  try {
    sessionStorage.removeItem(SAFE_KEY);
  } catch {
    /* Nothing to clear. */
  }
  safe = options.safe ?? false;
  state = { css: '', enabled: false, bytes: 0, version: '', loaded: false, failed: false };
  loading = false;
  cached = snapshot();
  syncLink();
}

/**
 * The instance custom CSS. It is only loaded after sign-in, so the sign-in page can never be
 * broken by it, and not at all in safe mode.
 */
export function useCustomCss() {
  const current = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  useEffect(() => {
    void load();
  }, []);
  const saveCss = useCallback((css: string) => send({ css }), []);
  const setEnabled = useCallback((enabled: boolean) => send({ enabled }), []);
  /** Saves a reviewed stylesheet and turns it on in one step. */
  const activate = useCallback((css: string) => send({ css, enabled: true }), []);
  return { ...current, saveCss, setEnabled, activate, leaveSafeMode };
}
