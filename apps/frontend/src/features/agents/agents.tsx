import { useRef, useState } from 'react';
import type { Service } from '@homora/shared';
import { Tabs, TabsContent } from '@homora/ui/tabs';
import { ProposalWorkspace } from './review/index';
import { AgentsHeader, AgentsNotices, AgentsOverview, AgentsTabList } from './agents-chrome';
import { useProposalViews } from './review/index';
import { AgentIdentityWorkspace } from './identities/index';
import { useAgentActivity } from './activity/index';
import { t } from '@/i18n';
import { useAgentWorkspace } from './use-agent-workspace';

export function Agents({
  services,
  onApplied,
  token,
  setToken,
  onSetupConnection,
}: {
  services: Service[];
  onApplied: () => void | Promise<void>;
  token: string;
  setToken: (token: string) => void;
  onSetupConnection: (draft: unknown) => void;
}) {
  const [creating, setCreating] = useState(false);
  const [connecting, setConnecting] = useState(false);
  // Name shown in the token dialog; the token itself lives in the parent so it survives navigation.
  const [tokenFor, setTokenFor] = useState('');
  const [view, setView] = useState<'proposals' | 'agents'>('proposals');
  const sectionRef = useRef<HTMLElement>(null);
  const workspace = useAgentWorkspace(onApplied, (name, value) => {
    setTokenFor(name);
    setToken(value);
  });
  const {
    agents,
    proposals,
    message,
    loadFailed,
    now,
    ttl,
    setTtl,
    reviewing,
    create: createAgent,
    rotate: rotateAgent,
    revoke: revokeAgent,
    saveTtl,
    pending,
    activeAgents,
    revokedAgents,
    expired,
    history,
  } = workspace;
  const events = useAgentActivity(proposals);
  const { review, approveMany, serviceFor, agentName, renderProposal, renderBatchItem, renderRow } =
    useProposalViews({ workspace, services, sectionRef, onSetupConnection, onApplied });

  return (
    <section ref={sectionRef} aria-label={t('agents.title')} className="flex flex-col gap-8">
      <AgentsHeader onConnect={() => setConnecting(true)} onCreate={() => setCreating(true)} />
      <AgentsOverview
        pending={proposals === null ? null : pending.length}
        active={agents === null ? null : activeAgents.length}
        approved={
          proposals === null ? null : proposals.filter((p) => p.state === 'approved').length
        }
        ttl={ttl}
        onTtlChange={setTtl}
        onSaveTtl={saveTtl}
      />
      <AgentsNotices message={message} loadFailed={loadFailed} />

      <Tabs
        value={view}
        onValueChange={(value) => setView(value === 'agents' ? 'agents' : 'proposals')}
        className="gap-6"
      >
        <AgentsTabList pending={pending.length} active={activeAgents.length} />

        <TabsContent value="proposals">
          <ProposalWorkspace
            proposalsLoaded={proposals !== null}
            pending={pending}
            expired={expired}
            history={history}
            reviewing={reviewing}
            now={now}
            agentName={agentName}
            serviceFor={serviceFor}
            onReview={(id, approve, batch) => void review(id, approve, batch)}
            onApproveMany={(ids) => void approveMany(ids)}
            renderProposal={renderProposal}
            renderBatchItem={renderBatchItem}
            renderRow={renderRow}
          />
        </TabsContent>

        <AgentIdentityWorkspace
          agentsLoaded={agents !== null}
          activeAgents={activeAgents}
          revokedAgents={revokedAgents}
          pending={pending}
          proposals={proposals ?? []}
          events={events}
          token={token}
          tokenFor={tokenFor}
          creating={creating}
          connecting={connecting}
          setToken={setToken}
          setTokenFor={setTokenFor}
          setCreating={setCreating}
          setConnecting={setConnecting}
          onCreate={createAgent}
          onRotate={rotateAgent}
          onRevoke={revokeAgent}
          onLinked={() => setView('agents')}
        />
      </Tabs>
    </section>
  );
}
