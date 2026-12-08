import { useCallback, useEffect, useRef, useState } from 'react';
import { inbox, type InboxPage as Result } from '@homora/contracts';
import { api } from '@/lib/api-client';
import { usePolling } from '@/hooks/use-polling';

/** The notifications inbox: polled, paged, and marked as read one at a time or all at once. */
export function useAlertsInbox() {
  const [data, setData] = useState<Result>();
  const [error, setError] = useState<'load' | 'action' | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const busy = busyKey !== null;
  const generation = useRef(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const load = useCallback(async (before?: number) => {
    const current = ++generation.current;
    try {
      const next = await api.request(inbox.list, { query: { limit: 20, before } });
      if (!Array.isArray(next.items) || typeof next.unread !== 'number') throw new TypeError();
      if (current !== generation.current) return;
      setData((previous) =>
        before && previous ? { ...next, items: [...previous.items, ...next.items] } : next,
      );
      setError(null);
    } catch {
      if (current === generation.current) {
        setError('load');
      }
    }
  }, []);
  usePolling(() => load(), 15_000);
  useEffect(() => {
    const counter = generation;
    return () => {
      counter.current++;
    };
  }, []);
  /** `key` names the control that was pressed (it shows the spinner); null marks without one. */
  async function mark(id: number | 'all', key: string | null) {
    setBusyKey(key ?? '');
    generation.current++;
    try {
      await (id === 'all'
        ? api.request(inbox.readAll)
        : api.request(inbox.read, { params: { id } }));
      if (key !== null) heading.current?.focus();
      await load();
    } catch {
      setError('action');
    } finally {
      setBusyKey(null);
    }
  }
  return { data, error, busyKey, busy, heading, load, mark };
}
