import { Fragment, useCallback, useEffect, useState, type MouseEvent } from 'react';
import { MemoryRouter, useNavigate } from 'react-router';
import { Toaster } from '@homora/ui/sonner';
import { AppRoutes } from '@/app-routes';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n';
import { isPlaygroundMode, registerPlaygroundRuntime } from '@/lib/runtime-mode';

export const PLAYGROUND_STORAGE_PREFIX = 'homora-playground:v1:';
const DEFAULT_INITIAL_ENTRIES = ['/'];

function noop() {
  // Playground has no real sign-out or session.
}

function ensurePlaygroundRegistered() {
  if (!isPlaygroundMode()) {
    registerPlaygroundRuntime({
      storagePrefix: PLAYGROUND_STORAGE_PREFIX,
      openService: () => {},
    });
  }
}

function PlaygroundRouterShell({
  onStorageWriteFailed,
}: {
  onStorageWriteFailed?: (error: unknown) => void;
}) {
  const navigate = useNavigate();
  const { locale } = useI18n();
  const [token, setToken] = useState('');
  useState(ensurePlaygroundRegistered);

  useEffect(() => {
    registerPlaygroundRuntime({
      storagePrefix: PLAYGROUND_STORAGE_PREFIX,
      openService: (serviceId) => {
        void navigate(`/services/${serviceId}`);
      },
      onStorageWriteFailed,
    });
    return () => {
      registerPlaygroundRuntime(null);
    };
  }, [navigate, onStorageWriteFailed]);

  /**
   * Defense-in-depth outbound link guard: only explicit documentation links marked with
   * `data-playground-external="docs"` may leave the static Playground app.
   */
  const guardOutboundClick = useCallback((event: MouseEvent<HTMLDivElement>) => {
    const target = event.target instanceof Element ? event.target.closest('a[href]') : null;
    if (!(target instanceof HTMLAnchorElement)) return;
    if (target.dataset.playgroundExternal === 'docs') return;
    const href = target.getAttribute('href') ?? '';
    if (/^(?:https?:|mailto:|tel:|\/\/)/i.test(href)) {
      event.preventDefault();
    }
  }, []);

  return (
    <div onClickCapture={guardOutboundClick} className="min-h-svh">
      <Fragment key={locale}>
        <AppRoutes onLogout={noop} token={token} setToken={setToken} />
      </Fragment>
    </div>
  );
}

export function PlaygroundApp({
  initialEntries = DEFAULT_INITIAL_ENTRIES,
  onStorageWriteFailed,
}: {
  initialEntries?: string[];
  onStorageWriteFailed?: (error: unknown) => void;
}) {
  const { theme } = useTheme();
  return (
    <MemoryRouter initialEntries={initialEntries}>
      <Toaster theme={theme} position="bottom-center" mobileOffset={{ bottom: 136 }} />
      <PlaygroundRouterShell onStorageWriteFailed={onStorageWriteFailed} />
    </MemoryRouter>
  );
}
