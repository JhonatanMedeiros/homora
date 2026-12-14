import { useEffect, useState } from 'react';
import { appearance as routes } from '@homora/contracts';
import type { ThemeFile } from '@homora/shared';
import { api, apiErrorText } from '@/lib/api-client';
import { t } from '@/i18n';

type Options = { id: string; name: string; wallpaper: boolean; css: boolean };

/** The file the chosen options would produce, as the server writes it. */
export function useThemeFile({ id, name, wallpaper, css }: Options) {
  const key = `${id} ${wallpaper} ${css}`;
  const [answer, setAnswer] = useState<{ key: string; file?: ThemeFile; error?: string }>({
    key: '',
  });
  useEffect(() => {
    let wanted = true;
    const query = {
      theme: id,
      name,
      ...(wallpaper ? { wallpaper: 'on' as const } : {}),
      ...(css ? { css: 'on' as const } : {}),
    };
    api.request(routes.themeFile, { query }).then(
      (file) => wanted && setAnswer({ key, file }),
      (failure) =>
        wanted && setAnswer({ key, error: apiErrorText(failure, t('themes.exportFailed')) }),
    );
    return () => {
      wanted = false;
    };
  }, [key, id, name, wallpaper, css]);
  // An answer for other options is never offered for download.
  return answer.key === key ? answer : { key };
}
