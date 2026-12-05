import { useEffect, useState } from 'react';
import { useLocation } from 'react-router';
import { isServiceAlias } from '@homora/shared';
import { services } from '@homora/contracts';
import { api, ApiError } from '@/lib/api-client';
import { t } from '@/i18n';

/** Opens the address behind a short `/go/<alias>` link. */
export function GoAlias() {
  const { pathname } = useLocation();
  const alias = pathname.startsWith('/go/') ? pathname.slice(4) : '';
  const [state, setState] = useState<'loading' | 'missing' | 'error'>('loading');
  useEffect(() => {
    if (!isServiceAlias(alias)) return;
    const controller = new AbortController();
    void api
      .request(services.openAlias, {
        params: { alias },
        signal: controller.signal,
        cache: 'no-store',
      })
      .then((body) => {
        const url = new URL(body.url);
        if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password)
          throw new Error('The alias points to an address that cannot be opened.');
        if (!controller.signal.aborted) window.location.assign(url.href);
        return url;
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        if (error instanceof ApiError && error.status === 401)
          window.location.replace(`/login?returnTo=${encodeURIComponent(pathname)}`);
        else setState(error instanceof ApiError && error.status === 404 ? 'missing' : 'error');
      });
    return () => controller.abort();
  }, [alias, pathname]);
  return (
    <main role="status">
      {t(
        !isServiceAlias(alias) || state === 'missing'
          ? 'alias.notFound'
          : state === 'error'
            ? 'alias.error'
            : 'alias.loading',
      )}
    </main>
  );
}
