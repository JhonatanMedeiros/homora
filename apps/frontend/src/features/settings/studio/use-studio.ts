import { useCallback, useEffect, useState } from 'react';
import {
  DEFAULT_IMAGE_DIM,
  DEFAULT_THEME_SETTINGS,
  IMAGE_DIM_MAX,
  IMAGE_DIM_STEP,
  appearanceOf,
  contrastProblems,
  parseThemeSettings,
  type AppearanceStudio,
  type AssetFacts,
  type ThemeSettings,
} from '@homora/shared';
import { appearance as routes } from '@homora/contracts';
import { api, ApiError, apiErrorText } from '@/lib/api-client';
import { t } from '@/i18n';
import { adoptAppearance } from '../use-appearance';
import { record, redo, startHistory, undo, type History } from './studio-history';
import { patchSettings } from './studio-patch';

type Saved = { revision: number; settings: ThemeSettings };
type Session = {
  saved: Saved;
  history: History<ThemeSettings>;
  assets: AssetFacts[];
};

/** Both sides of the comparison in the same canonical form, whatever order the server sent. */
const canonical = (settings: ThemeSettings) => parseThemeSettings(settings) ?? settings;

const savedOf = (view: AppearanceStudio): Saved => ({
  revision: view.revision,
  settings: canonical(view.state.own),
});

/** A picture dims until text stays readable over it, as an upload from Settings does. */
function readableDim(settings: ThemeSettings, assets: AssetFacts[]) {
  if (!settings.wallpaper) return settings;
  const wallpaper = { ...settings.wallpaper };
  const next = { ...settings, wallpaper };
  const problems = () =>
    contrastProblems(appearanceOf(next, (id) => assets.find((asset) => asset.id === id)));
  while (wallpaper.dim < IMAGE_DIM_MAX && problems().length > 0) wallpaper.dim += IMAGE_DIM_STEP;
  return next;
}

/** One editing session: what is saved, the draft with its history, and what writes them. */
export function useStudio() {
  const [session, setSession] = useState<Session | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [busy, setBusy] = useState<'save' | 'upload' | null>(null);
  const [error, setError] = useState('');
  const [conflict, setConflict] = useState(false);
  const [savedOnce, setSavedOnce] = useState(false);

  /** Reads what is saved. With `keepDraft` the edits stay and will be saved over it. */
  const load = useCallback(
    (keepDraft: boolean) =>
      api.request(routes.studio).then(
        (view) => {
          const saved = savedOf(view);
          setSession((current) => ({
            saved,
            history: keepDraft && current ? current.history : startHistory(saved.settings),
            assets: [...(keepDraft ? (current?.assets ?? []) : []), ...view.assets],
          }));
          setConflict(false);
          setError('');
          setLoadFailed(false);
          return true;
        },
        () => {
          setLoadFailed(true);
          return false;
        },
      ),
    [],
  );
  useEffect(() => {
    void load(false);
  }, [load]);

  const edit = useCallback(
    (change: (history: History<ThemeSettings>) => History<ThemeSettings>) => {
      setError('');
      setSavedOnce(false);
      setSession((current) => current && { ...current, history: change(current.history) });
    },
    [],
  );

  const draft = session?.history.present ?? DEFAULT_THEME_SETTINGS;
  const saved = session?.saved.settings ?? DEFAULT_THEME_SETTINGS;
  const assets = session?.assets ?? [];
  const lookup = (id: string) => assets.find((asset) => asset.id === id);
  const draftAppearance = appearanceOf(draft, lookup);
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);

  async function save() {
    if (!session) return;
    setBusy('save');
    setError('');
    try {
      const view = await api.request(routes.changes, {
        body: {
          revision: session.saved.revision,
          operations: [{ type: 'set-own', settings: session.history.present }],
        },
      });
      const next = savedOf(view);
      setSession((current) => current && { ...current, saved: next });
      adoptAppearance(appearanceOf(next.settings, lookup));
      setSavedOnce(true);
    } catch (failure) {
      if (failure instanceof ApiError && failure.status === 409) setConflict(true);
      else setError(apiErrorText(failure, t('studio.saveFailed')));
    } finally {
      setBusy(null);
    }
  }

  async function upload(file: File) {
    setBusy('upload');
    setError('');
    try {
      const { asset } = await api.request(routes.stageWallpaper, { file });
      setSession((current) => {
        if (!current) return current;
        const known = [...current.assets, asset];
        const present = current.history.present;
        const wallpaper = {
          asset: asset.id,
          position: present.wallpaper?.position ?? ('fill' as const),
          dim: present.wallpaper?.dim ?? DEFAULT_IMAGE_DIM,
        };
        return {
          ...current,
          assets: known,
          history: record(current.history, readableDim({ ...present, wallpaper }, known)),
        };
      });
      setSavedOnce(false);
    } catch (failure) {
      setError(apiErrorText(failure, t('studio.uploadFailed')));
    } finally {
      setBusy(null);
    }
  }

  return {
    loaded: session !== null,
    loadFailed,
    busy,
    error,
    conflict,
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
    reload: () => load(false),
    keepDraft: () => load(true),
  };
}

export type Studio = ReturnType<typeof useStudio>;
