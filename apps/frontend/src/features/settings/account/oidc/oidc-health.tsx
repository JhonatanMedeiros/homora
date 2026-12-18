import { useState } from 'react';
import { CircleCheck, TriangleAlert } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@homora/ui/alert';
import { Button } from '@homora/ui/button';
import { Spinner } from '@homora/ui/spinner';
import { FormError } from '@/components/form-error';
import { formatDateTime, t } from '@/i18n/index';
import { Section } from './oidc-section';
import { oidcFailed, type OidcAccount, type OidcActions } from '../use-oidc';

const PROBLEMS = {
  unreachable: 'account.oidcProblemUnreachable',
  issuer: 'account.oidcProblemIssuer',
  endpoints: 'account.oidcProblemEndpoints',
  signing: 'account.oidcProblemSigning',
} as const;

/** Tests the provider again; a failure is reported through `onError`. */
function TestAgainButton({
  onTest,
  onError,
}: {
  onTest: OidcActions['test'];
  onError: (error: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      disabled={busy}
      onClick={() => {
        void (async () => {
          setBusy(true);
          onError('');
          const result = await onTest();
          if (oidcFailed(result)) onError(result.error);
          setBusy(false);
        })();
      }}
    >
      {busy && <Spinner data-icon="inline-start" />}
      {t('account.oidcTestAgain')}
    </Button>
  );
}

/** Whether a sign-in could work now, and why the button is or is not offered. */
export function Health({ account, onTest }: { account: OidcAccount; onTest: OidcActions['test'] }) {
  const [error, setError] = useState('');
  const { status, failure, testedAt } = account.health;
  const visible = account.enabled && status !== 'failing' && account.identity?.current === true;
  return (
    <Section
      title={t('account.oidcProvider')}
      action={<TestAgainButton onTest={onTest} onError={setError} />}
    >
      {failure ? (
        <Alert variant="destructive">
          <TriangleAlert />
          <AlertTitle>{t('account.oidcFailing')}</AlertTitle>
          <AlertDescription>{t(PROBLEMS[failure])}</AlertDescription>
        </Alert>
      ) : (
        <p className="flex items-center gap-2 text-sm">
          {status === 'ok' && <CircleCheck aria-hidden="true" className="size-4 text-success" />}
          {t(status === 'ok' ? 'account.oidcWorking' : 'account.oidcNotTested')}
        </p>
      )}
      {testedAt && (
        <p className="text-xs text-muted-foreground">
          {t('account.oidcTestedAt', { date: formatDateTime(testedAt) })}
        </p>
      )}
      <p className="text-sm text-muted-foreground">
        {t(visible ? 'account.oidcButtonVisible' : 'account.oidcButtonHidden')}
      </p>
      <FormError>{error}</FormError>
    </Section>
  );
}
