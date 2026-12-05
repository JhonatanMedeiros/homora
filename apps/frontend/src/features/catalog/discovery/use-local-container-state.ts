import { useEffect, useState } from 'react';
import { discovery } from '@homora/contracts';
import { api } from '@/lib/api-client';

/** `enabled` is null while loading and when this installation has no local Docker access. */
export function useLocalContainerState() {
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const data = await api.request(discovery.state, { signal: controller.signal });
        if (!controller.signal.aborted && data.local?.configured === true)
          setEnabled(data.local.enabled === true);
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      }
    }
    void load();
    return () => controller.abort();
  }, []);

  async function change(value: boolean) {
    setBusy(true);
    setFailed(false);
    try {
      await api.request(discovery.setLocalState, { body: { enabled: value } });
      setEnabled(value);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return { enabled, busy, failed, change };
}
