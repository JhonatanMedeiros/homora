import { Button } from '@homora/ui/button';
import { Spinner } from '@homora/ui/spinner';
import { t } from '@/i18n/index';

/** Cancel, and the button that saves; it asks twice when the issuer changes. */
export function OidcConfigActions({
  busy,
  mustConfirm,
  complete,
  onCancel,
}: {
  busy: boolean;
  mustConfirm: boolean;
  complete: boolean;
  onCancel?: () => void;
}) {
  return (
    <div className="flex flex-wrap justify-end gap-2">
      {onCancel && (
        <Button type="button" variant="outline" onClick={onCancel}>
          {t('account.oidcCancel')}
        </Button>
      )}
      <Button type="submit" variant={mustConfirm ? 'destructive' : 'default'} disabled={busy}>
        {busy && <Spinner data-icon="inline-start" />}
        {t(
          mustConfirm
            ? 'account.oidcIssuerChangeConfirm'
            : complete
              ? 'account.oidcSaveAndTest'
              : 'account.oidcSaveDraft',
        )}
      </Button>
    </div>
  );
}
