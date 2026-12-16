import { useCallback, useEffect, useSyncExternalStore } from 'react';
import {
  DEFAULT_APPEARANCE,
  parseAppearance,
  type Appearance,
  type ContrastProblem,
  type Personalization,
} from '@homora/shared';
import { applyAppearance, sameAppearance } from './appearance';
import { resetWallpaperRuntime, scheduledLook } from '../backgrounds/index';
import { appearance as appearanceRoutes, type AppearanceView } from '@homora/contracts';
import { isRecord } from '@homora/utils';
import { api, ApiError, apiErrorText } from '@/lib/api-client';
import { appearanceScope, subscribeAppearanceScope } from '@/lib/page-appearance-scope';

type State = {
  /** The installation's look, without any page's changes. */
  appearance: Appearance;
  /** The theme in use and the pages that look different. */
  personalization: Personalization;
  loaded: boolean;
  failed: boolean;
};
const INITIAL: State = {
  appearance: DEFAULT_APPEARANCE,
  personalization: {},
  loaded: false,
  failed: false,
};
let state: State = INITIAL;
let loading = false;
/** When the look was last read or written, to notice what another device saved. */
let readAt = 0;
const STALE_MS = 30_000;
const POLL_MS = 60_000;
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
const getState = () => state;

/** The page on screen may have a look of its own. */
function paint() {
  const scope = appearanceScope();
  const look =
    (scope === null ? undefined : state.personalization.pages?.[scope]) ?? state.appearance;
  applyAppearance(scheduledLook(look, state.personalization.wallpapers, scope, paint));
}
subscribeAppearanceScope(paint);

function publish(next: Partial<State>) {
  if (next.appearance) readAt = Date.now();
  state = { ...state, ...next };
  if (next.appearance) paint();
  listeners.forEach((listener) => listener());
}

async function load() {
  if (loading || state.loaded) return;
  loading = true;
  try {
    const body = await api.request(appearanceRoutes.read);
    const parsed = parseAppearance(body.appearance);
    if (!parsed) throw new Error();
    const { personalization = {} } = body;
    publish({ appearance: parsed, personalization, loaded: true, failed: false });
  } catch {
    // Keep the default look; the page stays usable.
    publish({ loaded: true, failed: true });
  } finally {
    loading = false;
  }
}

/** Picks up a look saved elsewhere. Only the saved value changes; drafts are never touched. */
async function refresh() {
  if (loading || !state.loaded || Date.now() - readAt < STALE_MS) return;
  if (document.visibilityState === 'hidden') return;
  loading = true;
  const before = readAt;
  try {
    const body = await api.request(appearanceRoutes.read);
    const parsed = parseAppearance(body.appearance);
    // A save finished while this read was on its way: what it published is newer.
    if (parsed && readAt === before) {
      const { personalization = {} } = body;
      const same =
        sameAppearance(parsed, state.appearance) &&
        JSON.stringify(personalization) === JSON.stringify(state.personalization);
      if (same) readAt = Date.now();
      else publish({ appearance: parsed, personalization, failed: false });
    }
  } catch {
    // The look on screen stays; the next occasion tries again.
  } finally {
    loading = false;
  }
}

/** Reads the saved look again now, after another editor changed what it is made of. */
export async function reloadAppearance() {
  readAt = 0;
  await refresh();
}

export type SaveResult =
  | { ok: true }
  | { ok: false; message: string; problems?: ContrastProblem[] };

async function send(write: Promise<AppearanceView>): Promise<SaveResult> {
  try {
    const body = await write;
    const parsed = parseAppearance(body.appearance);
    if (!parsed) return { ok: false, message: '' };
    const { personalization = {} } = body;
    publish({ appearance: parsed, personalization, failed: false });
    return { ok: true };
  } catch (error) {
    // A contrast refusal lists what would be unreadable next to its code.
    const body = error instanceof ApiError ? error.body : undefined;
    return {
      ok: false,
      message: apiErrorText(error, ''),
      problems:
        isRecord(body) && Array.isArray(body.problems)
          ? (body.problems as ContrastProblem[])
          : undefined,
    };
  }
}

/** Takes over a look another editor just saved, so the page repaints at once. */
export function adoptAppearance(appearance: Appearance, personalization: Personalization = {}) {
  publish({ appearance, personalization, loaded: true, failed: false });
}

/** Test helper: forgets everything so each test starts from the default look. */
export function resetAppearanceStore() {
  state = INITIAL;
  loading = false;
  readAt = 0;
  resetWallpaperRuntime();
  applyAppearance(DEFAULT_APPEARANCE);
}

/**
 * The instance appearance. It lives on the server so every device shows the same look; it is
 * fetched once per page load and applied to the document root as soon as it arrives.
 */
export function useAppearance() {
  const current = useSyncExternalStore(subscribe, getState, getState);
  useEffect(() => {
    void load();
    const again = () => void refresh();
    const timer = setInterval(again, POLL_MS);
    window.addEventListener('focus', again);
    document.addEventListener('visibilitychange', again);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', again);
      document.removeEventListener('visibilitychange', again);
    };
  }, []);
  const save = useCallback(
    (appearance: Appearance) => send(api.request(appearanceRoutes.save, { body: appearance })),
    [],
  );
  const reset = useCallback(() => send(api.request(appearanceRoutes.reset)), []);
  const uploadImage = useCallback(
    (file: Blob) => send(api.request(appearanceRoutes.setBackground, { file })),
    [],
  );
  const removeImage = useCallback(() => send(api.request(appearanceRoutes.removeBackground)), []);
  return { ...current, save, reset, uploadImage, removeImage };
}
