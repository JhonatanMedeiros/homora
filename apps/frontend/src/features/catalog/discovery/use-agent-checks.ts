import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { discovery } from '@homora/contracts';
import { t } from '@/i18n';
import { api, explained } from '@/lib/api-client';
import type { AgentCheck } from './push-source-model';

async function fetchChecks(sourceId: string, signal?: AbortSignal) {
  return (await api.request(discovery.sourceChecks, { params: { id: sourceId }, signal })).checks;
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
      await explained(
        api.request(discovery.acceptCheck, { params: { id: sourceId, key: check.key } }),
        t('push.failed'),
      );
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
