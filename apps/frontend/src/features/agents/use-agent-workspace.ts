import { toast } from 'sonner';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { agents as agentRoutes, proposals as proposalRoutes } from '@homora/contracts';
import { byNewest, parseDiff, type Agent, type AgentScope } from './identities/index';
import { byDecision } from './proposal-cards/index';
import { t } from '@/i18n';
import {
  pauseProposalPolling,
  PROPOSALS_POLL_MS,
  refreshProposals,
  useProposals,
} from './use-pending-proposals';
import { ApiError, api, apiErrorText } from '@/lib/api-client';
import { invalidate, useApiQuery } from '@/lib/server-state';

const codeOf = (error: unknown) => (error instanceof ApiError ? error.code : undefined);

/** Agent identity, proposal lifecycle, and API state for the agents management page. */
export function useAgentWorkspace(
  onApplied: () => void | Promise<void>,
  onToken: (name: string, value: string) => void,
) {
  const proposals = useProposals();
  const [message, setMessage] = useState('');
  const [now, setNow] = useState(() => Date.now());
  /** The proposal being decided: one decision at a time, so a re-render never moves a click. */
  const [reviewing, setReviewing] = useState<string | null>(null);
  const reviewLock = useRef(false);
  /** What the user typed; until then the saved setting. */
  const [ttlDraft, setTtl] = useState<string | null>(null);
  const [recreating, setRecreating] = useState(false);
  // Opening the page renews the stale proposals that destroy nothing, then lists them again.
  useEffect(() => {
    void api
      .request(proposalRoutes.refreshStale)
      .catch(() => null)
      .then(() => refreshProposals(true))
      .catch(() => null);
  }, []);
  const agentQuery = useApiQuery(agentRoutes.list, undefined, {
    refetchInterval: reviewing === null ? PROPOSALS_POLL_MS : false,
  });
  const agents: Agent[] | null = agentQuery.data ?? null;
  const loadFailed = agentQuery.isError;

  const settings = useApiQuery(proposalRoutes.settings);
  const ttl = ttlDraft ?? String(settings.data?.ttlMinutes ?? 15);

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
    await Promise.all([invalidate(agentRoutes.list), refreshProposals(true).catch(() => {})]);
  }, []);

  /** Renews the stale proposals that destroy nothing: on demand only, never from the poll. */
  const refreshStale = useCallback(async () => {
    const renewedNow = await api.request(proposalRoutes.refreshStale).then(
      () => true,
      () => false,
    );
    if (renewedNow) await load();
  }, [load]);

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible') void refreshStale();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [refreshStale]);

  async function create(name: string, scopes: AgentScope[]): Promise<boolean> {
    setMessage('');
    const result = await api
      .request(agentRoutes.issue, { body: { name, scopes } })
      .catch(() => null);
    if (!result) return false;
    onToken(name, result.token);
    await load();
    return true;
  }

  async function rotate(agent: Agent) {
    const result = await api
      .request(agentRoutes.rotate, { params: { id: agent.id } })
      .catch(() => null);
    if (!result) {
      setMessage(t('agents.rotateFailed'));
      toast.error(t('agents.rotateFailed'));
      return;
    }
    onToken(agent.name, result.token);
    await load();
  }

  async function revoke(agent: Agent) {
    const revoked = await api.request(agentRoutes.revoke, { params: { id: agent.id } }).then(
      () => true,
      () => false,
    );
    if (revoked) {
      await load();
      toast.success(t('agents.revokeDone'));
    } else {
      setMessage(t('agents.revokeFailed'));
      toast.error(t('agents.revokeFailed'));
    }
  }

  async function undo(id: string, batch: boolean) {
    const undone = await api
      .request(batch ? proposalRoutes.undoBatch : proposalRoutes.undo, { params: { id } })
      .then(
        () => true,
        () => false,
      );
    if (undone) toast.success(t('agents.undone'));
    else toast.error(t('agents.undoFailed'));
    await load();
  }

  /** Decides a proposal; false when it could not be decided. `quiet` leaves the success toast to the caller. */
  async function review(id: string, approve: boolean, batch = false, quiet = false) {
    if (reviewLock.current) return false;
    reviewLock.current = true;
    pauseProposalPolling(true);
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
    let result: { state: string; token?: string; agentId?: string };
    try {
      result = batch
        ? await api.request(proposalRoutes.reviewBatch, { params: { id }, body: { approve } })
        : await api.request(proposalRoutes.review, { params: { id }, body: { approve } });
    } catch (error) {
      const unexpected = !(error instanceof ApiError) || error.status >= 500;
      const code = codeOf(error);
      const feedback = t(
        unexpected
          ? 'agents.reviewError'
          : code === 'batch-conflict'
            ? 'agents.batchConflict'
            : code === 'config-changed'
              ? 'agents.configChanged'
              : code === 'proposal-unavailable'
                ? 'agents.proposalUnavailable'
                : 'agents.reviewFailed',
      );
      setMessage(feedback);
      toast.error(feedback);
      await load();
      return false;
    }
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

  async function recreate(id: string) {
    setRecreating(true);
    let feedback = t('agents.recreated');
    const recreated = await api.request(proposalRoutes.recreate, { params: { id } }).then(
      () => true,
      (error: unknown) => {
        feedback =
          codeOf(error) === 'config-changed'
            ? t('agents.recreateChanged')
            : apiErrorText(error, t('agents.recreateFailed'));
        return false;
      },
    );
    if (recreated) toast.success(feedback);
    else {
      setMessage(feedback);
      toast.error(feedback);
    }
    await load();
    setRecreating(false);
  }

  async function refresh(id: string) {
    try {
      await api.request(proposalRoutes.refresh, { params: { id } });
      toast.success(t('agents.refreshed'));
    } catch (error) {
      const feedback = apiErrorText(error, t('agents.refreshFailed'));
      setMessage(feedback);
      toast.error(feedback);
    }
    await load();
  }

  async function saveTtl(event: FormEvent): Promise<boolean> {
    event.preventDefault();
    const saved = await api
      .request(proposalRoutes.setSettings, { body: { ttlMinutes: Number(ttl) } })
      .then(
        () => true,
        () => false,
      );
    if (!saved) {
      setMessage(t('agents.ttlFailed'));
      toast.error(t('agents.ttlFailed'));
      return false;
    }
    setMessage('');
    toast.success(t('agents.ttlSaved'));
    return true;
  }

  const effective = (proposals ?? []).map((proposal) =>
    (proposal.state === 'pending' || proposal.state === 'stale') &&
    // oxlint-disable-next-line react/purity -- a proposal expires at the time of this render
    proposal.expiresAt <= Date.now()
      ? Object.assign({}, proposal, { state: 'expired' })
      : proposal,
  );
  const pending = effective
    .filter((proposal) => proposal.state === 'pending' || proposal.state === 'stale')
    .sort(byNewest);
  const activeAgents = (agents ?? []).filter((agent) => !agent.revokedAt);
  const revokedAgents = (agents ?? []).filter((agent) => agent.revokedAt);
  const expired = effective.filter((proposal) => proposal.state === 'expired');
  const history = effective
    .filter(
      (proposal) =>
        proposal.state !== 'pending' && proposal.state !== 'stale' && proposal.state !== 'expired',
    )
    .sort(byDecision);

  return {
    agents,
    proposals,
    message: message || (settings.isError ? t('agents.ttlFailed') : ''),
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
