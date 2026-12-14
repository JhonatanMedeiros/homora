import { useCallback, useState } from 'react';
import { DEFAULT_THEME_SETTINGS, appearanceOf, contrastProblems } from '@homora/shared';
import type { ThemeSettings } from '@homora/shared';
import { appearance as routes } from '@homora/contracts';
import { api, apiErrorText } from '@/lib/api-client';
import { t } from '@/i18n';
import { record, redo, undo, type History } from './studio-history';
import { patchSettings } from './studio-patch';
import {
  OWN,
  inUse,
  isOfficialTarget,
  lookupIn,
  nextSession,
  savedSettings,
  withWallpaper,
} from './studio-session';
import { useStudioSession } from './use-studio-session';

/** One editing session: what is saved, the draft with its history, and what writes them. */
export function useStudio() {
  const { session, setSession, setBusy, setError, write, load, ...status } = useStudioSession();
  const [savedOnce, setSavedOnce] = useState(false);

  const edit = useCallback(
    (change: (history: History<ThemeSettings>) => History<ThemeSettings>) => {
      setError('');
      setSavedOnce(false);
      setSession((current) => current && { ...current, history: change(current.history) });
    },
    [setError, setSession],
  );

  const target = session?.target ?? OWN;
  const view = session?.view ?? null;
  const assets = session?.assets ?? [];
  const lookup = lookupIn(assets);
  const draft = session?.history.present ?? DEFAULT_THEME_SETTINGS;
  const saved = view ? savedSettings(view, target) : DEFAULT_THEME_SETTINGS;
  const draftAppearance = appearanceOf(draft, lookup);
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);

  /** Writes the draft over the look being edited. Official themes are saved as copies instead. */
  async function save() {
    if (!session || isOfficialTarget(target)) return;
    const theme = session.view.state.themes.find((item) => item.id === target);
    const settings = session.history.present;
    const done = await write([
      theme
        ? { type: 'update-theme', id: theme.id, name: theme.name, settings }
        : { type: 'set-own', settings },
    ]);
    if (done) setSavedOnce(true);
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
    loaded: session !== null,
    view,
    assets,
    target,
    inUse: view ? target === inUse(view) : true,
    official: isOfficialTarget(target),
    savedOnce,
    dirty,
    draft,
    draftAppearance,
    savedAppearance: appearanceOf(saved, lookup),
    // An unchanged look is not judged again, however old the release that saved it.
    problems: dirty ? contrastProblems(draftAppearance) : [],
    canUndo: (session?.history.past.length ?? 0) > 0,
    canRedo: (session?.history.future.length ?? 0) > 0,
    patch: (patch: Parameters<typeof patchSettings>[1], tag: string | null = null) =>
      edit((history) => record(history, patchSettings(history.present, patch), tag)),
    undo: () => edit(undo),
    redo: () => edit(redo),
    reset: () => edit((history) => record(history, DEFAULT_THEME_SETTINGS)),
    save,
    upload,
    open,
    write,
    reload: () => load(false),
    keepDraft: () => load(true),
  };
}

export type Studio = ReturnType<typeof useStudio>;
