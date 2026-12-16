import { Alert, AlertDescription } from '@homora/ui/alert';
import { t } from '@/i18n/index';
import { labelAddress } from '../paths';

const LOCAL = /^(?:localhost|127\.|\[::1\])/u;

/** Where the codes will lead, and what printing them gives away. */
export function LabelDestination({ origin, host }: { origin: string; host: string }) {
  return (
    <Alert>
      <AlertDescription>
        <p>{t('inventory.labels.destination', { address: labelAddress(origin, '…') })}</p>
        <p>{t('inventory.labels.exposes')}</p>
        {LOCAL.test(host) ? <p>{t('inventory.labels.localAddress')}</p> : null}
      </AlertDescription>
    </Alert>
  );
}
