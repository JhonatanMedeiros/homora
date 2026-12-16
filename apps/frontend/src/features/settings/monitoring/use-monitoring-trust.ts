import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { monitoring, type MonitoringTrust as Trust } from '@homora/contracts';
import { t } from '@/i18n/index';
import { api } from '@/lib/api-client';

/** The certificate authorities Homora trusts for checks, and uploading or removing a bundle. */
export function useMonitoringTrust() {
  const [trust, setTrust] = useState<Trust | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState<'upload' | 'remove' | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    api
      .request(monitoring.trust, { signal: controller.signal })
      .then(setTrust)
      .catch(() => {
        if (!controller.signal.aborted) setError(t('settings.trust.loadError'));
      });
    return () => controller.abort();
  }, []);
  async function change(remove: boolean) {
    setError('');
    setBusy(remove ? 'remove' : 'upload');
    try {
      if (!remove && (!file || file.size > 65_536)) throw new Error();
      setTrust(
        remove
          ? await api.request(monitoring.removeTrust)
          : await api.request(monitoring.setTrust, {
              body: { bundle: (await file?.text()) ?? '' },
            }),
      );
      setFile(null);
      toast.success(t('settings.trust.saved'));
    } catch {
      setError(t('settings.trust.saveError'));
      toast.error(t('settings.trust.saveError'));
    } finally {
      setBusy(null);
    }
  }
  return { trust, file, setFile, error, busy, change };
}
