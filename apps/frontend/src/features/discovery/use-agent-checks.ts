import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { apiError, t } from '@/i18n';
import { listOf, objectOf, readJson } from '@/lib/response';
import type { AgentCheck } from './push-source-model';

async function fetchChecks(sourceId: string, signal?: AbortSignal) {
  const response = await fetch(`/api/discovery/sources/${sourceId}/checks`, { signal });
  if (!response.ok) throw new Error(t('agentChecks.loadFailed'));
  const data = await readJson(response, objectOf<{ checks: unknown }>({ checks: 'array' }));
  return listOf(
    objectOf<AgentCheck>({
      key: 'string',
      name: 'string',
      type: 'string',
      interval: 'number',
      reported: 'boolean',
    }),
  )(data.checks);
}

/** One agent's reported checks, and turning one into a monitor (ADR 0045). */
export function useAgentChecks(sourceId: string, onAccepted: () => void | Promise<void>) {
  const [checks, setChecks] = useState<AgentCheck[] | null>(null);
  const [error, setError] = useState('');
  const [adding, setAdding] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setChecks(await fetchChecks(sourceId));
  }, [sourceId]);

  useEffect(() => {
    const controller = new AbortController();
    fetchChecks(sourceId, controller.signal)
      .then(setChecks)
      .catch(() => {
        if (!controller.signal.aborted) setError(t('agentChecks.loadFailed'));
      });
    return () => controller.abort();
  }, [sourceId]);

  async function accept(check: AgentCheck) {
    setAdding(check.key);
    setError('');
    try {
      const response = await fetch(
        `/api/discovery/sources/${sourceId}/checks/${encodeURIComponent(check.key)}/accept`,
        { method: 'POST' },
      );
      if (!response.ok) {
        const body: unknown = await response.json().catch(() => null);
        throw new Error(apiError(body, t('push.failed')));
      }
      toast.success(t('agentChecks.addedToast', { name: check.name }));
      await reload();
      await onAccepted();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : t('push.failed'));
    } finally {
      setAdding(null);
    }
  }

  return { checks, error, adding, accept };
}
