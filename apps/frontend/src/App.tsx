import { useTheme } from '@/hooks/use-theme';
import { isServiceAlias } from '@homora/shared';
import { Fragment, useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation, matchRoutes } from 'react-router';
import { t, useI18n } from '@/i18n';
import {
  accountPath,
  accountSections,
  settingsPath,
  settingsSections,
} from '@/features/settings/sections';
import { useAuth } from '@/features/shell/auth/use-auth';
import { AuthLoading } from '@/features/shell/auth/auth-loading';
import { FormSelectLabelsProvider } from '@homora/ui/form-select';
import { Toaster } from '@homora/ui/sonner';
import { splitPage } from '@/components/split-page';
import { useDatePreferencesKey } from '@/lib/date-preferences';

// The public status page, the sign-in page and the signed-in app are separate downloads, so a
// visitor of one does not wait for the others.
const AuthPage = splitPage(
  async () => (await import('@/pages/auth-page')).AuthPage,
  <AuthLoading />,
);
const StatusPage = splitPage(
  async () => (await import('@/pages/status-page')).StatusPage,
  <AuthLoading />,
);
const AppRoutes = splitPage(async () => (await import('@/app-routes')).AppRoutes, <AuthLoading />);
// Ask for the page this address will show alongside the session check; most visits are signed in.
const firstPage = { '/login': AuthPage, '/status': StatusPage }[window.location.pathname];
(firstPage ?? AppRoutes).warm();

const validPaths = [
  '/',
  '/services',
  '/services/:id',
  '/tools',
  '/tools/:slug',
  // A scanned label opens a record after sign-in.
  '/inventory/*',
  '/maintenance',
  '/tv',
  '/manage',
  '/manage/services/new',
  '/manage/services/:id/edit',
  '/manage/probes',
  '/manage/integrations',
  '/manage/agents',
  '/manage/activity',
  '/account',
  ...accountSections.map((section) => accountPath(section.id)),
  '/manage/account',
  '/manage/settings',
  ...settingsSections.map((section) => settingsPath(section.id)),
].map((path) => ({ path }));
function validDestination(path: string) {
  return (
    path.startsWith('/') &&
    !path.startsWith('//') &&
    !path.includes('?') &&
    !path.includes('#') &&
    !/[\\%]/u.test(path) &&
    (Boolean(matchRoutes(validPaths, path)) ||
      (path.startsWith('/go/') && isServiceAlias(path.slice(4))))
  );
}

function SignedInRoutes() {
  const {
    status,
    error,
    expired,
    challenge,
    redirecting,
    submit,
    submitPasskey,
    submitOidc,
    verifyTwoFactor,
    cancelChallenge,
    logout,
    retry,
  } = useAuth();
  const [token, setToken] = useState('');
  useEffect(() => {
    if (!token) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [token]);
  const { locale } = useI18n();
  const datePreferences = useDatePreferencesKey();
  const location = useLocation();
  const onLogout = () => {
    if (token && !window.confirm(t('token.leaveWarning'))) return;
    setToken('');
    void logout();
  };
  const authPage = (
    <AuthPage
      status={status}
      error={error}
      notice={expired ? t('auth.sessionExpired') : undefined}
      challenge={challenge}
      onSubmit={submit}
      onPasskey={submitPasskey}
      onOidc={submitOidc}
      redirecting={redirecting}
      onVerify={verifyTwoFactor}
      onCancelChallenge={cancelChallenge}
      onRetry={retry}
    />
  );
  // The sign-in page only appears once the server answered, or failed and needs a retry.
  if (!status) return error ? authPage : <AuthLoading />;
  if (!status.authenticated) {
    if (location.pathname !== '/login')
      return (
        <Navigate
          replace
          to={`/login?returnTo=${encodeURIComponent(validDestination(location.pathname) ? location.pathname : '/')}`}
        />
      );
    return authPage;
  }
  if (location.pathname === '/login') {
    const destination = new URLSearchParams(location.search).get('returnTo') ?? '/';
    return <Navigate replace to={validDestination(destination) ? destination : '/'} />;
  }
  return (
    <Fragment key={`${locale}|${datePreferences}`}>
      <FormSelectLabelsProvider
        searchPlaceholder={t('common.searchOptions')}
        emptyLabel={t('common.noOptions')}
      >
        <AppRoutes onLogout={onLogout} token={token} setToken={setToken} />
      </FormSelectLabelsProvider>
    </Fragment>
  );
}

export function App() {
  const { theme } = useTheme();
  return (
    <BrowserRouter>
      <Toaster theme={theme} position="bottom-center" mobileOffset={{ bottom: 136 }} />
      <Routes>
        {/* Anonymous and outside the authenticated shell: SignedInRoutes (and its auth calls) never mount here. */}
        <Route path="/status" element={<StatusPage />} />
        <Route path="*" element={<SignedInRoutes />} />
      </Routes>
    </BrowserRouter>
  );
}
