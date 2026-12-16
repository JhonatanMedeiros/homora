import { ShieldAlert } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@homora/ui/alert';
import { Button } from '@homora/ui/button';
import { t } from '@/i18n/index';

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

/** The same warning on a presentation started straight from a page, until it is acknowledged. */
export function QuickStartWarning({ onClose }: { onClose: () => void }) {
  return (
    <div className="flex flex-col items-start gap-2">
      <TrustedWarning />
      <Button type="button" variant="outline" size="sm" onClick={onClose}>
        {t('tvSetup.quickWarning')}
      </Button>
    </div>
  );
}
