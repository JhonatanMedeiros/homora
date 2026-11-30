import { useEffect, useState } from 'react';

/** `enabled` is null while loading and when this installation has no local Docker access. */
export function useLocalContainerState() {
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch('/api/discovery/state', { signal: controller.signal });
        if (!response.ok) throw new Error();
        const data = await response.json();
        if (!controller.signal.aborted && data?.local?.configured === true)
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
      const response = await fetch('/api/discovery/state', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled: value }),
      });
      if (!response.ok) throw new Error();
      setEnabled(value);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return { enabled, busy, failed, change };
}
