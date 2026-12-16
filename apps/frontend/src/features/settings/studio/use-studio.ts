import { useCallback, useState } from 'react';
import { DEFAULT_THEME_SETTINGS, appearanceOf, contrastProblems } from '@homora/shared';
import type { OverrideField } from '@homora/shared';
import { appearance as routes } from '@homora/contracts';
import { api, apiErrorText } from '@/lib/api-client';
import { t } from '@/i18n';
import {
  inheritField,
  isPageDraft,
  pageTarget,
  patchDraft,
  savedDraft,
  settingsFor,
  targetPageId,
  type Draft,
} from './studio-draft';
import { record, redo, undo, type History } from './studio-history';
import type { patchSettings } from './studio-patch';
import {
  OWN,
  inUse,
  isOfficialTarget,
  lookupIn,
  nextSession,
  withWallpaper,
  type Session,
} from './studio-session';
import { useStudioSession } from './use-studio-session';

/** The operation that saves the draft of the look being edited. */
function saveOperation({ view, target, history }: Session) {
  const draft = history.present;
  const pageId = targetPageId(target);
  if (isPageDraft(draft)) return { type: 'set-page' as const, pageId: pageId!, ...draft };
  const theme = view.state.themes.find((item) => item.id === target);
  return theme
    ? { type: 'update-theme' as const, id: theme.id, name: theme.name, settings: draft }
    : { type: 'set-own' as const, settings: draft };
}

/** What the screen shows of the session: the draft, what is saved and how they differ. */
function describe(session: Session | null) {
  const target = session?.target ?? OWN;
  const view = session?.view ?? null;
  const assets = session?.assets ?? [];
  const lookup = lookupIn(assets);
  const present: Draft = session?.history.present ?? DEFAULT_THEME_SETTINGS;
  const saved = view ? savedDraft(view, target) : DEFAULT_THEME_SETTINGS;
  const draft = settingsFor(view, present);
  const draftAppearance = appearanceOf(draft, lookup);
  const dirty = JSON.stringify(present) !== JSON.stringify(saved);
  const pageId = targetPageId(target);
  return {
    loaded: session !== null,
    view,
    assets,
    target,
    pageId,
    page: isPageDraft(present) ? present : null,
    inUse: view ? pageId !== null || target === inUse(view) : true,
    official: isOfficialTarget(target),
    dirty,
    draft,
    draftAppearance,
    savedAppearance: appearanceOf(settingsFor(view, saved), lookup),
    // An unchanged look is not judged again, however old the release that saved it.
    // A page is always judged: its base may have changed under it.
    problems: dirty || isPageDraft(present) ? contrastProblems(draftAppearance) : [],
    canUndo: (session?.history.past.length ?? 0) > 0,
    canRedo: (session?.history.future.length ?? 0) > 0,
  };
}

/** One editing session: what is saved, the draft with its history, and what writes them. */
export function useStudio() {
  const { session, setSession, setBusy, setError, write, load, ...status } = useStudioSession();
  const [savedOnce, setSavedOnce] = useState(false);

  const edit = useCallback(
    (change: (history: History<Draft>, current: Session) => History<Draft>) => {
      setError('');
      setSavedOnce(false);
      setSession((current) => current && { ...current, history: change(current.history, current) });
    },
    [setError, setSession],
  );
  const change = (next: (draft: Draft) => Draft) =>
    edit((history) => record(history, next(history.present)));

  /** Writes the draft over the look being edited. Official themes are saved as copies instead. */
  async function save() {
    if (!session || isOfficialTarget(session.target)) return;
    if (await write([saveOperation(session)])) setSavedOnce(true);
  }

  async function upload(file: File) {
    setBusy('upload');
    setError('');
    try {
      const { asset } = await api.request(routes.stageWallpaper, { file });
      setSession((current) => current && withWallpaper(current, asset));
      setSavedOnce(false);
    } catch (failure) {
      setError(apiErrorText(failure, t('studio.uploadFailed')));
    } finally {
      setBusy(null);
    }
  }

  /** Puts a picture of the library on the draft. */
  function choose(id: string) {
    const asset = session?.assets.find((current) => current.id === id);
    if (!asset) return;
    setSession((current) => current && withWallpaper(current, asset));
    setSavedOnce(false);
  }

  /** Opens another saved look in the editor, dropping the draft. */
  const open = (next: string) => {
    setSavedOnce(false);
    setError('');
    setSession(
      (current) => current && nextSession(current, current.view, { target: next, restart: true }),
    );
  };

  return {
    ...status,
    ...describe(session),
    savedOnce,
    patch: (patch: Parameters<typeof patchSettings>[1], tag: string | null = null) =>
      edit((history, current) =>
        record(history, patchDraft(current.view, history.present, patch), tag),
      ),
    /** Takes what another page changes, as this page's draft. */
    copyFrom: (other: number) =>
      edit((history, current) => record(history, savedDraft(current.view, pageTarget(other)))),
    /** Page drafts only: the theme the page starts from. */
    setBase: (themeId: string | null) =>
      change((draft) => (isPageDraft(draft) ? { ...draft, themeId } : draft)),
    /** Page drafts only: one field follows the base again. */
    inherit: (field: OverrideField) =>
      change((draft) => (isPageDraft(draft) ? inheritField(draft, field) : draft)),
    undo: () => edit(undo),
    redo: () => edit(redo),
    /** The shipped look, or for a page, nothing of its own. */
    reset: () =>
      change((draft) =>
        isPageDraft(draft) ? { themeId: null, overrides: {} } : DEFAULT_THEME_SETTINGS,
      ),
    save,
    upload,
    choose,
    library: session?.view.state.library ?? [],
    open,
    write,
    reload: () => load(false),
    keepDraft: () => load(true),
  };
}

export type Studio = ReturnType<typeof useStudio>;
