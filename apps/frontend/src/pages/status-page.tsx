import { useCallback, useEffect, useState } from 'react';
import { Moon, RefreshCw, Sun } from 'lucide-react';
import { Button } from '@homora/ui/button';
import { CopyButton } from '@/components/copy-button';
import type { PublicStatus } from '@/features/monitoring/public-status/index';
import { PublicStatusView } from '@/features/monitoring/public-status/index';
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
  const [refreshing, setRefreshing] = useState(false);
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'));
  const [state, setState] = useState<'loading' | 'ready' | 'closed' | 'gateway' | 'error'>(
    'loading',
  );

  const load = useCallback(async (manual = false) => {
    if (manual) setRefreshing(true);
    try {
      // Same-origin cookies are sent on purpose: behind an access gateway such as Cloudflare
      // Access, omitting them would break the page even for visitors who already signed in.
      // `manual` lets a gateway redirect be told apart from a plain network failure.
      const body = await api.request(publicStatus.read, { redirect: 'manual' });
      setData(body);
      setState('ready');
    } catch (error) {
      // A manual redirect answers with status 0: a gateway asks the visitor to sign in.
      const closed = error instanceof ApiError && (error.status === 0 || error.status === 404);
      if (closed) {
        setData(null);
        setState(error.status === 0 ? 'gateway' : 'closed');
      } else setState((current) => (current === 'ready' ? 'ready' : 'error'));
    } finally {
      if (manual) setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const poll = async () => {
      if (!active) return;
      await load(false);
      if (active) timer = setTimeout(() => void poll(), REFRESH_MS);
    };
    void poll();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [load]);

  useEffect(() => {
    if (getLocale() !== locale) return;
    document.title = data?.title || t('publicStatus.title');
  }, [data?.title, locale]);

  function toggleTheme() {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle('dark', next);
    try {
      window.localStorage.setItem('homora-theme', next ? 'dark' : 'light');
    } catch {
      // Storage unavailable.
    }
  }

  return (
    <main
      key={locale}
      className="mx-auto flex min-h-dvh w-full max-w-5xl flex-col gap-8 px-4 py-10"
    >
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-3xl leading-tight">{data?.title || t('publicStatus.title')}</h1>
          {data?.description && (
            <p className="mt-2 max-w-[65ch] text-muted-foreground">{data.description}</p>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          {state === 'ready' && (
            <>
              <Button
                type="button"
                variant="outline"
                size="icon-sm"
                disabled={refreshing}
                aria-label={t('publicStatus.refresh')}
                title={t('publicStatus.refresh')}
                onClick={() => void load(true)}
              >
                <RefreshCw
                  aria-hidden="true"
                  className={refreshing ? 'size-3.5 animate-spin' : 'size-3.5'}
                />
              </Button>
              <CopyButton
                iconOnly
                variant="outline"
                text={window.location.href}
                label={t('publicStatus.copyLink')}
                doneLabel={t('publicStatus.linkCopied')}
              />
            </>
          )}
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            aria-label={t('publicStatus.themeToggle')}
            title={t('publicStatus.themeToggle')}
            onClick={toggleTheme}
          >
            {dark ? (
              <Sun className="size-3.5" aria-hidden="true" />
            ) : (
              <Moon className="size-3.5" aria-hidden="true" />
            )}
          </Button>
        </div>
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
