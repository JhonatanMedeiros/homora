import { useCallback, useEffect, useState } from 'react';
import { parseWallpaperPlan, type AppearanceStudio, type AssetFacts } from '@homora/shared';
import { appearance as routes } from '@homora/contracts';
import { api, apiErrorText } from '@/lib/api-client';
import { t } from '@/i18n';
import { reloadAppearance } from '../appearance/index';
import { draftOf, operationsOf, type WallpaperDraft } from './wallpaper-draft';

type Loaded = { view: AppearanceStudio; draft: WallpaperDraft; assets: AssetFacts[] };

const loadedFrom = (view: AppearanceStudio): Loaded => ({
  view,
  draft: draftOf(view),
  assets: view.assets,
});

/** The library and the schedules as they are saved, and the edits waiting to be. */
export function useWallpaperEditor() {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [busy, setBusy] = useState<'save' | 'upload' | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(
    () =>
      api.request(routes.studio).then(
        (view) => {
          setLoaded(loadedFrom(view));
          setError('');
          return true;
        },
        () => {
          setError(t('wallpapers.loadFailed'));
          return false;
        },
      ),
    [],
  );
  useEffect(() => {
    void load();
  }, [load]);

  const change = useCallback((edit: (draft: WallpaperDraft) => WallpaperDraft) => {
    setLoaded((current) => current && { ...current, draft: edit(current.draft) });
  }, []);

  const operations = loaded ? operationsOf(draftOf(loaded.view), loaded.draft) : [];
  const valid = loaded
    ? Object.values(loaded.draft.plans).every((plan) => parseWallpaperPlan(plan) !== null)
    : false;

  async function save() {
    if (!loaded) return;
    setBusy('save');
    setError('');
    try {
      const view = await api.request(routes.changes, {
        body: { revision: loaded.view.revision, operations },
      });
      setLoaded(loadedFrom(view));
      await reloadAppearance();
    } catch (failure) {
      setError(apiErrorText(failure, t('wallpapers.saveFailed')));
    } finally {
      setBusy(null);
    }
  }

  /** Stores the picture aside; it joins the library when the changes are saved. */
  async function upload(file: File) {
    setBusy('upload');
    setError('');
    try {
      const { asset } = await api.request(routes.stageWallpaper, { file });
      const label = file.name.replace(/\.[^.]*$/, '').slice(0, 80);
      setLoaded(
        (current) =>
          current && {
            ...current,
            assets: [...current.assets, asset],
            draft: {
              ...current.draft,
              library: [...current.draft.library, { id: asset.id, label }],
            },
          },
      );
    } catch (failure) {
      setError(apiErrorText(failure, t('wallpapers.saveFailed')));
    } finally {
      setBusy(null);
    }
  }

  return { loaded, busy, error, dirty: operations.length > 0, valid, change, save, upload, load };
}
