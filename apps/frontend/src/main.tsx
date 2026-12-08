import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { ErrorBoundary } from './components/error-boundary';
// oxlint-disable-next-line import/no-unassigned-import -- global stylesheet
import './style.css';
import { initTheme } from './hooks/use-theme';
import { initInterfaceStyle } from './hooks/use-interface-style';
import { loadLocale } from './i18n';
initTheme();
initInterfaceStyle();
// Text is drawn once its language is here. If the download fails the app still opens.
await loadLocale().catch(() => {});
createRoot(document.querySelector<HTMLElement>('#root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
);
