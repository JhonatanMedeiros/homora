import { useEffect, useState } from 'react';
import type { PublicStatus } from '@/features/public-status/public-status-model';
import { PublicStatusView } from '@/features/public-status/public-status-view';
import { formatDateTime, t, useI18n } from '@/i18n';
import { PublicStatusSkeleton } from '@/components/skeletons';
import { objectOf, readJson } from '@/lib/response';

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
        const response = await fetch('/api/public/status', { redirect: 'manual' });
        if (!active) return;
        if (response.type === 'opaqueredirect') {
          setData(null);
          setState('gateway');
          return;
        }
        if (response.status === 404) {
          setData(null);
          setState('closed');
          return;
        }
        if (!response.ok) throw new Error();
        setData(await readJson(response, objectOf<PublicStatus>({ services: 'array' })));
        setState('ready');
      } catch {
        if (active) setState((current) => (current === 'ready' ? 'ready' : 'error'));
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
