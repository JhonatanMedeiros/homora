import { useState } from 'react';
import { iconLibrary, services } from '@homora/contracts';
import type { IconFile } from '@homora/shared';
import { api, apiErrorText } from '@/lib/api-client';
import { invalidate, useApiQuery } from '@/lib/server-state';
import { t } from '@/i18n';

/** The library on screen, and its changes. Each change also refreshes the cards that show icons. */
export function useIconLibrary() {
  const query = useApiQuery(iconLibrary.list);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  /** Null when it failed; the message is then on screen. */
  async function run<T>(work: () => Promise<T>): Promise<T | null> {
    setBusy(true);
    setError('');
    try {
      return await work();
    } catch (failure) {
      setError(apiErrorText(failure, t('iconLibrary.failed')));
      return null;
    } finally {
      setBusy(false);
    }
  }

  const change = async (request: () => Promise<unknown>) =>
    (await run(async () => {
      await request();
      await invalidate(iconLibrary.list, services.list);
      return true;
    })) === true;

  return {
    icons: query.data?.icons,
    loadFailed: query.isError,
    reload: () => void query.refetch(),
    busy,
    error,
    clearError: () => setError(''),
    fail: setError,
    inspect: (files: IconFile[]) =>
      run(async () => (await api.request(iconLibrary.inspect, { body: { files } })).candidates),
    add: (files: IconFile[], choices: { key: string; name: string; assignTo?: number }[]) =>
      change(() => api.request(iconLibrary.add, { body: { files, choices } })),
    update: (id: string, body: { name?: string; file?: IconFile }) =>
      change(() => api.request(iconLibrary.update, { params: { id }, body })),
    remove: (id: string, replacement?: string) =>
      change(() =>
        api.request(iconLibrary.remove, {
          params: { id },
          body: replacement === undefined ? {} : { replacement },
        }),
      ),
  };
}

export type IconLibraryState = ReturnType<typeof useIconLibrary>;
