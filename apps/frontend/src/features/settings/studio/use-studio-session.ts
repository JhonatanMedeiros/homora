import { useCallback, useEffect, useState } from 'react';
import { resolveAppearance, type AppearanceOperation } from '@homora/shared';
import { appearance as routes } from '@homora/contracts';
import { api, ApiError, apiErrorText } from '@/lib/api-client';
import { t } from '@/i18n';
import { adoptAppearance } from '../use-appearance';
import { lookupIn, nextSession, type Session } from './studio-session';

/** Reading and writing the saved appearance; every write names the revision it was based on. */
export function useStudioSession() {
  const [session, setSession] = useState<Session | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [busy, setBusy] = useState<'save' | 'upload' | null>(null);
  const [error, setError] = useState('');
  const [conflict, setConflict] = useState(false);

  /** Reads what is saved. With `keepDraft` the edits stay and will be saved over it. */
  const load = useCallback(
    (keepDraft: boolean) =>
      api.request(routes.studio).then(
        (view) => {
          setSession((current) => nextSession(current, view, { restart: !keepDraft }));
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

  /** Applies all the operations or none, then repaints the page with what is now in use. */
  async function write(
    operations: AppearanceOperation[],
    options?: Parameters<typeof nextSession>[2],
  ) {
    if (!session) return false;
    setBusy('save');
    setError('');
    try {
      const view = await api.request(routes.changes, {
        body: { revision: session.view.revision, operations },
      });
      setSession((current) => nextSession(current, view, options));
      const lookup = lookupIn([...session.assets, ...view.assets]);
      const { activeThemeId, themes } = view.state;
      const name = themes.find((theme) => theme.id === activeThemeId)?.name;
      adoptAppearance(
        resolveAppearance(view.state, lookup),
        activeThemeId === null ? undefined : { id: activeThemeId, name },
      );
      return true;
    } catch (failure) {
      if (failure instanceof ApiError && failure.code === 'appearance-stale') setConflict(true);
      else setError(apiErrorText(failure, t('studio.saveFailed')));
      return false;
    } finally {
      setBusy(null);
    }
  }

  return {
    session,
    setSession,
    loadFailed,
    busy,
    setBusy,
    error,
    setError,
    conflict,
    write,
    load,
  };
}
