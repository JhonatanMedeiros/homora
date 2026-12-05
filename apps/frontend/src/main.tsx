import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { ErrorBoundary } from './components/error-boundary';
import './style.css';
import { initTheme } from './hooks/use-theme';
import { initInterfaceStyle } from './hooks/use-interface-style';
initTheme();
initInterfaceStyle();
createRoot(document.querySelector<HTMLElement>('#root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
);
