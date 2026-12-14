import { ShieldAlert } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@homora/ui/alert';
import { t } from '@/i18n';

/** Shown wherever TV Mode is set up: the presentation is not a restricted account. */
export function TrustedWarning() {
  return (
    <Alert>
      <ShieldAlert />
      <AlertTitle>{t('tvSetup.trustedTitle')}</AlertTitle>
      <AlertDescription>{t('tvSetup.trusted')}</AlertDescription>
    </Alert>
  );
}
