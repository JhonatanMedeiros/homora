import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { ErrorBoundary } from '@/components/error-boundary';
import { initInterfaceStyle } from '@/hooks/use-interface-style';
import { initTheme } from '@/hooks/use-theme';
import { loadLocale, syncStoredLocale } from '@/i18n';
import { configureApiClient } from '@/lib/api-client';
import { registerPlaygroundRuntime } from '@/lib/runtime-mode';
// oxlint-disable-next-line import/no-unassigned-import -- global stylesheet
import '@/style.css';
import { createPlaygroundTransport } from './engine/router';
import { PlaygroundStore } from './engine/store';
import { PLAYGROUND_STORAGE_PREFIX, PlaygroundApp } from './playground-app';

const store = new PlaygroundStore();

// Register storage namespace before reading theme/style/locale preferences so Playground never
// reads or mutates preferences belonging to an installed Homora instance.
registerPlaygroundRuntime({
  storagePrefix: PLAYGROUND_STORAGE_PREFIX,
  openService: () => {},
});

configureApiClient({ fetch: createPlaygroundTransport(store) });

initTheme();
initInterfaceStyle();
const initialLocale = syncStoredLocale();
await loadLocale(initialLocale).catch(() => {});

createRoot(document.querySelector<HTMLElement>('#root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <PlaygroundApp />
    </ErrorBoundary>
  </StrictMode>,
);
