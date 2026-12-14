import {
  Fragment,
  useCallback,
  useEffect,
  useState,
  useSyncExternalStore,
  type MouseEvent,
} from 'react';
import { MemoryRouter, useNavigate } from 'react-router';
import { Toaster } from '@homora/ui/sonner';
import { AppRoutes } from '@/app-routes';
import { useTheme } from '@/hooks/use-theme';
import { useViewPreferences } from '@/hooks/use-view-preferences';
import { useI18n } from '@/i18n';
import { isPlaygroundMode, registerPlaygroundRuntime } from '@/lib/runtime-mode';
import { PlaygroundController } from './engine/controller';
import { GuidedTour, PlaygroundBar } from './ui/dialogs';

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
  controller,
  onStorageWriteFailed,
}: {
  controller: PlaygroundController;
  onStorageWriteFailed?: (error: unknown) => void;
}) {
  const navigate = useNavigate();
  const { locale } = useI18n();
  const { setArrange } = useViewPreferences();
  const [token, setToken] = useState('');
  const [simulateOpen, setSimulateOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const [tourStep, setTourStep] = useState(0);
  useState(ensurePlaygroundRegistered);

  const snapshot = useSyncExternalStore(
    controller.subscribe,
    controller.getSnapshot,
    controller.getSnapshot,
  );

  useEffect(() => {
    registerPlaygroundRuntime({
      storagePrefix: PLAYGROUND_STORAGE_PREFIX,
      openService: (serviceId) => {
        void navigate(`/services/${serviceId}`);
      },
      onStorageWriteFailed: onStorageWriteFailed ?? controller.markStorageWriteFailed,
    });
    return () => {
      registerPlaygroundRuntime(null);
    };
  }, [controller, navigate, onStorageWriteFailed]);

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

  const state = controller.store.getState();
  const hasServices = state.services.length > 0;
  const hasPendingProposals = state.proposals.some((p) => p.state === 'pending');

  return (
    <div onClickCapture={guardOutboundClick} className="flex min-h-svh flex-col">
      <PlaygroundBar
        controller={controller}
        snapshot={snapshot}
        simulateOpen={simulateOpen}
        onSimulateOpenChange={setSimulateOpen}
        onStartTour={() => {
          setTourStep(0);
          setTourOpen(true);
        }}
        onScenarioChanged={() => {
          setArrange('group');
          void navigate('/');
        }}
      />
      <div className="min-w-0 flex-1">
        <Fragment key={`${locale}:${snapshot.scenarioId}`}>
          <AppRoutes onLogout={noop} token={token} setToken={setToken} />
        </Fragment>
      </div>
      <GuidedTour
        open={tourOpen}
        stepIndex={tourStep}
        onStepChange={setTourStep}
        onClose={() => {
          setTourOpen(false);
          controller.setTourDismissed(true);
        }}
        onNavigate={(path, arrange) => {
          if (arrange) setArrange(arrange);
          void navigate(path);
        }}
        onOpenSimulate={() => setSimulateOpen(true)}
        onSwitchScenario={async (id) => {
          await controller.switchScenario(id);
        }}
        activeScenario={snapshot.scenarioId}
        hasServices={hasServices}
        hasPendingProposals={hasPendingProposals}
      />
    </div>
  );
}

export function PlaygroundApp({
  controller: providedController,
  initialEntries = DEFAULT_INITIAL_ENTRIES,
  onStorageWriteFailed,
}: {
  controller?: PlaygroundController;
  initialEntries?: string[];
  onStorageWriteFailed?: (error: unknown) => void;
}) {
  const { theme } = useTheme();
  const [fallbackController] = useState(
    () => providedController ?? new PlaygroundController(undefined, { enablePersistence: false }),
  );
  const controller = providedController ?? fallbackController;

  return (
    <MemoryRouter initialEntries={initialEntries}>
      <Toaster theme={theme} position="bottom-center" mobileOffset={{ bottom: 136 }} />
      <PlaygroundRouterShell controller={controller} onStorageWriteFailed={onStorageWriteFailed} />
    </MemoryRouter>
  );
}
