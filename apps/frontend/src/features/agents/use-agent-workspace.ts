import { toast } from 'sonner';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { byNewest, parseDiff, type Agent } from './agent-model';
import { apiError, t } from '@/i18n';
import {
  pauseProposalPolling,
  PROPOSALS_POLL_MS,
  refreshProposals,
  useProposals,
} from './use-pending-proposals';
import { listOf, objectOf, readJson } from '@/lib/response';

async function fetchAgentData(): Promise<Agent[]> {
  const [agentResponse] = await Promise.all([fetch('/api/agents'), refreshProposals(true)]);
  if (!agentResponse.ok) throw new Error();
  return readJson(agentResponse, listOf(objectOf<Agent>({ id: 'string' })));
}

/** Agent identity, proposal lifecycle, and API state for the agents management page. */
export function useAgentWorkspace(
  onApplied: () => void | Promise<void>,
  onToken: (name: string, value: string) => void,
) {
  const [agents, setAgents] = useState<Agent[] | null>(null);
  const proposals = useProposals();
  const [message, setMessage] = useState('');
  const [loadFailed, setLoadFailed] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  /** The proposal being decided: one decision at a time, so a re-render never moves a click. */
  const [reviewing, setReviewing] = useState<string | null>(null);
  const reviewLock = useRef(false);
  const loadVersion = useRef(0);
  const [ttl, setTtl] = useState('15');
  const [recreating, setRecreating] = useState(false);

  useEffect(() => {
    fetch('/api/proposal-settings')
      .then((response) =>
        response.ok ? response.json() : Promise.reject(new Error('unavailable')),
      )
      .then((data: { ttlMinutes: number }) => setTtl(String(data.ttlMinutes)))
      .catch(() => setMessage(t('agents.ttlFailed')));
  }, []);

  useEffect(() => {
    const tick = () => setNow(Date.now());
    const interval = window.setInterval(tick, 30_000);
    const next = (proposals ?? [])
      .filter(
        (proposal) =>
          (proposal.state === 'pending' || proposal.state === 'stale') && proposal.expiresAt > now,
      )
      .reduce((min, proposal) => Math.min(min, proposal.expiresAt), Infinity);
    const timeout = Number.isFinite(next)
      ? window.setTimeout(tick, Math.max(0, next - Date.now()))
      : undefined;
    return () => {
      window.clearInterval(interval);
      window.clearTimeout(timeout);
    };
  }, [proposals, now]);

  const load = useCallback(async () => {
    const version = ++loadVersion.current;
    try {
      const agentData = await fetchAgentData();
      if (version !== loadVersion.current) return;
      setAgents(agentData);
      setLoadFailed(false);
    } catch {
      if (version === loadVersion.current) setLoadFailed(true);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const version = ++loadVersion.current;
    // Opening the page renews the stale proposals that destroy nothing before they are listed.
    fetch('/api/proposals/refresh-stale', { method: 'POST' })
      .catch(() => null)
      .then(() => fetchAgentData())
      .then((agentData) => {
        if (active && version === loadVersion.current) {
          setAgents(agentData);
          setLoadFailed(false);
        }
      })
      .catch(() => {
        if (active && version === loadVersion.current) setLoadFailed(true);
      });
    return () => {
      active = false;
    };
  }, []);

  /** Renews the stale proposals that destroy nothing: on demand only, never from the poll. */
  const refreshStale = useCallback(async () => {
    const response = await fetch('/api/proposals/refresh-stale', { method: 'POST' }).catch(
      () => null,
    );
    if (response?.ok) await load();
  }, [load]);

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible') void refreshStale();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [refreshStale]);

  useEffect(() => {
    let active = true;
    const timer = window.setInterval(() => {
      if (document.visibilityState !== 'visible' || reviewLock.current) return;
      const version = ++loadVersion.current;
      fetch('/api/agents')
        .then((response) =>
          response.ok
            ? readJson(response, listOf(objectOf<Agent>({ id: 'string' })))
            : Promise.reject(new Error('unavailable')),
        )
        .then((agentData) => {
          if (!active || reviewLock.current || version !== loadVersion.current) return;
          setAgents(agentData);
          setLoadFailed(false);
        })
        .catch(() => {
          if (active && !reviewLock.current && version === loadVersion.current) setLoadFailed(true);
        });
    }, PROPOSALS_POLL_MS);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, []);

  async function create(name: string, scopes: string[]): Promise<boolean> {
    setMessage('');
    const response = await fetch('/api/agents', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, scopes }),
    }).catch(() => null);
    if (!response?.ok) return false;
    const result = await readJson(response, objectOf<{ token: string }>({ token: 'string' }));
    onToken(name, result.token);
    await load();
    return true;
  }

  async function rotate(agent: Agent) {
    const response = await fetch(`/api/agents/${agent.id}/rotate`, { method: 'POST' }).catch(
      () => null,
    );
    if (!response?.ok) {
      setMessage(t('agents.rotateFailed'));
      toast.error(t('agents.rotateFailed'));
      return;
    }
    const result = await readJson(response, objectOf<{ token: string }>({ token: 'string' }));
    onToken(agent.name, result.token);
    await load();
  }

  async function revoke(agent: Agent) {
    const response = await fetch(`/api/agents/${agent.id}/revoke`, { method: 'POST' }).catch(
      () => null,
    );
    if (response?.ok) {
      await load();
      toast.success(t('agents.revokeDone'));
    } else {
      setMessage(t('agents.revokeFailed'));
      toast.error(t('agents.revokeFailed'));
    }
  }

  async function undo(id: string, batch: boolean) {
    const response = await fetch(
      batch ? `/api/proposal-batches/${id}/undo` : `/api/proposals/${id}/undo`,
      { method: 'POST' },
    ).catch(() => null);
    if (response?.ok) toast.success(t('agents.undone'));
    else toast.error(t('agents.undoFailed'));
    await load();
  }

  /** Decides a proposal; false when it could not be decided. `quiet` leaves the success toast to the caller. */
  async function review(id: string, approve: boolean, batch = false, quiet = false) {
    if (reviewLock.current) return false;
    reviewLock.current = true;
    pauseProposalPolling(true);
    loadVersion.current += 1;
    setReviewing(id);
    try {
      return await decide(id, approve, batch, quiet);
    } finally {
      reviewLock.current = false;
      pauseProposalPolling(false);
      setReviewing(null);
    }
  }

  async function decide(id: string, approve: boolean, batch: boolean, quiet: boolean) {
    const response = await fetch(
      batch ? `/api/proposal-batches/${id}/review` : `/api/proposals/${id}/review`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ approve }),
      },
    ).catch(() => null);
    if (response?.ok) {
      const result = await readJson(response, objectOf<{ token?: string; agentId?: string }>());
      const approved = proposals?.find((proposal) => proposal.id === id);
      const diff = approved ? parseDiff(approved.diff) : null;
      if (result.token) {
        // A newly created identity is not in the loaded list yet: name it from the proposal.
        const proposedName = (diff?.change as { name?: unknown } | undefined)?.name;
        onToken(
          agents?.find((agent) => agent.id === result.agentId)?.name ??
            (typeof proposedName === 'string' ? proposedName : t('agents.fallbackName')),
          result.token,
        );
      }
      const feedback = approve
        ? t(diff?.change?.kind === 'connection-setup' ? 'agents.approvedSetup' : 'agents.approved')
        : t('agents.rejected');
      // An approval already changed the configuration; a rejection can be taken back for a moment.
      if (approve) {
        if (!quiet) toast.success(feedback);
      } else
        toast.success(feedback, {
          duration: 8000,
          action: { label: t('proposal.undo'), onClick: () => void undo(id, batch) },
        });
      await load();
      await onApplied();
      return true;
    }
    const body = response
      ? await readJson(response, objectOf<{ code?: string }>()).catch(() => null)
      : null;
    const unexpected = !response || response.status >= 500;
    const feedback = t(
      unexpected
        ? 'agents.reviewError'
        : body?.code === 'batch-conflict'
          ? 'agents.batchConflict'
          : body?.code === 'config-changed'
            ? 'agents.configChanged'
            : body?.code === 'proposal-unavailable'
              ? 'agents.proposalUnavailable'
              : 'agents.reviewFailed',
    );
    setMessage(feedback);
    toast.error(feedback);
    await load();
    return false;
  }

  async function recreate(id: string) {
    setRecreating(true);
    const response = await fetch(`/api/proposals/${id}/recreate`, { method: 'POST' }).catch(
      () => null,
    );
    const body = response?.ok
      ? null
      : response
        ? await readJson(response, objectOf<{ code?: string }>()).catch(() => null)
        : null;
    const feedback = response?.ok
      ? t('agents.recreated')
      : body?.code === 'config-changed'
        ? t('agents.recreateChanged')
        : apiError(body, t('agents.recreateFailed'));
    if (response?.ok) toast.success(feedback);
    else {
      setMessage(feedback);
      toast.error(feedback);
    }
    await load();
    setRecreating(false);
  }

  async function refresh(id: string) {
    const response = await fetch(`/api/proposals/${id}/refresh`, { method: 'POST' }).catch(
      () => null,
    );
    if (response?.ok) toast.success(t('agents.refreshed'));
    else {
      const body = response
        ? await readJson(response, objectOf<{ code?: string }>()).catch(() => null)
        : null;
      const feedback = apiError(body, t('agents.refreshFailed'));
      setMessage(feedback);
      toast.error(feedback);
    }
    await load();
  }

  async function saveTtl(event: FormEvent): Promise<boolean> {
    event.preventDefault();
    const response = await fetch('/api/proposal-settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ttlMinutes: Number(ttl) }),
    }).catch(() => null);
    if (!response?.ok) {
      setMessage(t('agents.ttlFailed'));
      toast.error(t('agents.ttlFailed'));
      return false;
    }
    setMessage('');
    toast.success(t('agents.ttlSaved'));
    return true;
  }

  const effective = (proposals ?? []).map((proposal) =>
    (proposal.state === 'pending' || proposal.state === 'stale') && proposal.expiresAt <= Date.now()
      ? { ...proposal, state: 'expired' }
      : proposal,
  );
  const pending = effective
    .filter((proposal) => proposal.state === 'pending' || proposal.state === 'stale')
    .sort(byNewest);
  const activeAgents = (agents ?? []).filter((agent) => !agent.revokedAt);
  const revokedAgents = (agents ?? []).filter((agent) => agent.revokedAt);
  const expired = effective.filter((proposal) => proposal.state === 'expired');
  const history = effective.filter(
    (proposal) =>
      proposal.state !== 'pending' && proposal.state !== 'stale' && proposal.state !== 'expired',
  );

  return {
    agents,
    proposals,
    message,
    setMessage,
    loadFailed,
    now,
    ttl,
    setTtl,
    recreating,
    reviewing,
    load,
    create,
    rotate,
    revoke,
    review,
    recreate,
    refresh,
    saveTtl,
    pending,
    activeAgents,
    revokedAgents,
    expired,
    history,
  };
}
