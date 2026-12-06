import { useEffect, useState } from 'react';
import type { PublicStatus } from '@/features/monitoring/public-status/public-status-model';
import { PublicStatusView } from '@/features/monitoring/public-status/public-status-view';
import { formatDateTime, getLocale, t, useI18n } from '@/i18n';
import { PublicStatusSkeleton } from '@/components/skeletons';
import { publicStatus } from '@homora/contracts';
import { api, ApiError } from '@/lib/api-client';

const REFRESH_MS = 45_000;

/**
 * Anonymous page. It must only ever call GET /api/public/status: no session, no
 * /api/auth/* and no other endpoint.
 */
export function StatusPage() {
  const { locale } = useI18n();
  const [data, setData] = useState<PublicStatus | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'closed' | 'gateway' | 'error'>(
    'loading',
  );
  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const load = async () => {
      try {
        // Same-origin cookies are sent on purpose: behind an access gateway such as Cloudflare
        // Access, omitting them would break the page even for visitors who already signed in.
        // `manual` lets a gateway redirect be told apart from a plain network failure.
        const body = await api.request(publicStatus.read, { redirect: 'manual' });
        if (!active) return;
        setData(body);
        setState('ready');
      } catch (error) {
        if (!active) return;
        // A manual redirect answers with status 0: a gateway asks the visitor to sign in.
        const closed = error instanceof ApiError && (error.status === 0 || error.status === 404);
        if (closed) {
          setData(null);
          setState(error.status === 0 ? 'gateway' : 'closed');
        } else setState((current) => (current === 'ready' ? 'ready' : 'error'));
      } finally {
        if (active) timer = setTimeout(() => void load(), REFRESH_MS);
      }
    };
    void load();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, []);
  useEffect(() => {
    if (getLocale() !== locale) return;
    document.title = data?.title || t('publicStatus.title');
  }, [data?.title, locale]);
  return (
    <main
      key={locale}
      className="mx-auto flex min-h-dvh w-full max-w-5xl flex-col gap-8 px-4 py-10"
    >
      <header>
        <h1 className="text-3xl leading-tight">{data?.title || t('publicStatus.title')}</h1>
        {data?.description && (
          <p className="mt-2 max-w-[65ch] text-muted-foreground">{data.description}</p>
        )}
      </header>
      {state === 'loading' && <PublicStatusSkeleton label={t('publicStatus.loading')} />}
      {state === 'closed' && (
        <p className="text-muted-foreground">{t('publicStatus.unavailable')}</p>
      )}
      {state === 'gateway' && (
        <p role="status" className="text-muted-foreground">
          {t('publicStatus.gateway')}
        </p>
      )}
      {state === 'error' && (
        <p role="status" className="text-muted-foreground">
          {t('publicStatus.error')}
        </p>
      )}
      {state === 'ready' && data && <PublicStatusView data={data} />}
      <footer className="mt-auto text-xs text-muted-foreground">
        {data && <p>{t('publicStatus.updated', { time: formatDateTime(data.updatedAt) })}</p>}
        <p>{t('publicStatus.footer')}</p>
      </footer>
    </main>
  );
}
