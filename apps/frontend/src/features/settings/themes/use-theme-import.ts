import { useState } from 'react';
import { appearance as routes } from '@homora/contracts';
import { THEME_FILE_MAX_BYTES, type ThemeImport } from '@homora/shared';
import { api, apiErrorText } from '@/lib/api-client';
import { t } from '@/i18n';

/** Reads the chosen file and asks the server what is in it. Nothing is saved or applied. */
export function useThemeImport() {
  const [file, setFile] = useState<{ name: string; size: number } | null>(null);
  const [read, setRead] = useState<ThemeImport | null>(null);
  const [error, setError] = useState('');

  const clear = () => {
    setFile(null);
    setRead(null);
    setError('');
  };

  async function choose(chosen: File) {
    clear();
    setFile({ name: chosen.name, size: chosen.size });
    if (chosen.size > THEME_FILE_MAX_BYTES) return setError(t('apiError.theme-file-too-large'));
    let body: unknown;
    try {
      body = JSON.parse(await chosen.text());
    } catch {
      return setError(t('apiError.theme-file-invalid'));
    }
    try {
      setRead(await api.request(routes.inspectTheme, { body }));
    } catch (failure) {
      setError(apiErrorText(failure, t('themes.importFailed')));
    }
  }

  return { file, read, error, choose, clear };
}
