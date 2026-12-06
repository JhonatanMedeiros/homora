import { useEffect, useRef, useState } from 'react';
import type { EvidenceBundle } from '@homora/shared';
import { monitoring } from '@homora/contracts';
import { useNow } from '@/hooks/use-now';
import { api } from '@/lib/api-client';
import { useMonitorNames } from '@/features/monitoring/investigation/use-monitor-names';

type Summary = {
  from: string;
  to: string;
  truncated: boolean;
  evidence: EvidenceBundle;
  monitors: { monitorId: number; opened: number; recovered: number; total: number }[];
  monitorsTruncated: boolean;
};

/** The operational summary of a period: loaded when asked for, reloaded when the period changes. */
export function useOperationalSummary() {
  const [enabled, setEnabled] = useState(false);
  const now = useNow();
  const [range, setRange] = useState<'24h' | '7d'>('24h');
  const [data, setData] = useState<Summary | null>(null);
  const monitorName = useMonitorNames(data !== null);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [seenQuery, setSeenQuery] = useState({ enabled, range, attempt });
  if (seenQuery.enabled !== enabled || seenQuery.range !== range || seenQuery.attempt !== attempt) {
    setSeenQuery({ enabled, range, attempt });
    if (enabled) {
      setLoading(true);
      setData(null);
      setFailed(false);
    }
  }
  const requestedAttempt = useRef(attempt);
  useEffect(() => {
    const generation = attempt;
    requestedAttempt.current = generation;
    if (!enabled) return;
    const controller = new AbortController();
    const isCurrent = () =>
      !controller.signal.aborted && Object.is(requestedAttempt.current, generation);
    void api
      .request(monitoring.operationalSummary, { query: { range }, signal: controller.signal })
      .then((result) => {
        if (isCurrent()) setData(result);
        return null;
      })
      .catch(() => {
        if (isCurrent()) setFailed(true);
      })
      .finally(() => {
        if (isCurrent()) setLoading(false);
      });
    return () => controller.abort();
  }, [enabled, range, attempt]);
  const events = data?.evidence.items.filter((item) => item.kind === 'fact') ?? [];

  return {
    enabled,
    setEnabled,
    now,
    range,
    setRange,
    data,
    monitorName,
    failed,
    loading,
    reload: () => setAttempt((n) => n + 1),
    events,
  };
}
