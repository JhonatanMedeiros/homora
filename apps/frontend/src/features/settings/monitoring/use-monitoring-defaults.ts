import { toast } from 'sonner';
import { useEffect, useState } from 'react';
import { t } from '@/i18n/index';
import { services } from '@homora/contracts';
import { api } from '@/lib/api-client';

export function useMonitoringDefaults() {
  const [allowPrivate, setAllowPrivate] = useState<boolean | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    api
      .request(services.defaults, { signal: controller.signal })
      .then((data) => setAllowPrivate(data.allowPrivate))
      .catch(() => {
        if (!controller.signal.aborted) setError(t('settings.monitoring.loadError'));
      });
    return () => controller.abort();
  }, []);

  async function change(next: boolean) {
    setError('');
    try {
      await api.request(services.setDefaults, { body: { allowPrivate: next } });
      setAllowPrivate(next);
      toast.success(t('settings.monitoring.saved'));
    } catch {
      setError(t('settings.monitoring.saveError'));
      toast.error(t('settings.monitoring.saveError'));
    }
  }

  return { allowPrivate, error, change };
}
