import { useState } from 'react';
import type { Agent, AgentScope, Proposal } from './agent-model';
import { AgentCard } from './agent-card';
import { AgentDialog } from './agent-dialog';
import { AgentIdentityList } from './agent-identity-list';
import { agentEvents } from '../activity/index';
import type { ActivityEvent } from '@/features/monitoring/activity/index';
import { ConnectDialog } from '../connecting/index';
import { NewAgentDialog } from './new-agent-dialog';
import { TokenDialog } from '../connecting/index';
import { TabsContent } from '@homora/ui/tabs';
import { useLinkedItem } from '@/hooks/use-linked-item';
import { t } from '@/i18n/index';

type Props = {
  agentsLoaded: boolean;
  activeAgents: Agent[];
  revokedAgents: Agent[];
  pending: Proposal[];
  proposals: Proposal[];
  /** Audited proposal events, or `null` while they load. */
  events: ActivityEvent[] | null;
  token: string;
  tokenFor: string;
  creating: boolean;
  connecting: boolean;
  setToken: (token: string) => void;
  setTokenFor: (name: string) => void;
  setCreating: (open: boolean) => void;
  setConnecting: (open: boolean) => void;
  onCreate: (name: string, scopes: AgentScope[]) => Promise<boolean>;
  onRotate: (agent: Agent) => Promise<void>;
  onRevoke: (agent: Agent) => Promise<void>;
  /** A link asked for one agent: brings this list forward. */
  onLinked: () => void;
};

/** Identity management: list states, creation, token handling, rotation, and revocation. */
export function AgentIdentityWorkspace({
  agentsLoaded,
  activeAgents,
  revokedAgents,
  pending,
  proposals,
  events,
  token,
  tokenFor,
  creating,
  connecting,
  setToken,
  setTokenFor,
  setCreating,
  setConnecting,
  onCreate,
  onRotate,
  onRevoke,
  onLinked,
}: Props) {
  const [opened, setOpened] = useState<Agent | null>(null);

  useLinkedItem(agentsLoaded, (id) => {
    const agent = activeAgents.find((entry) => entry.id === id);
    if (!agent) return;
    onLinked();
    setOpened(agent);
  });

  const create = async (name: string, scopes: AgentScope[]) => {
    const created = await onCreate(name, scopes);
    if (created) setCreating(false);
    return created;
  };
  const cardFor = (agent: Agent) => {
    const mine = agentEvents(agent, events ?? [], proposals);
    return (
      <li key={agent.id} className="flex">
        <AgentCard
          agent={agent}
          pending={pending.filter((proposal) => proposal.author === agent.id).length}
          approved={
            proposals.filter(
              (proposal) => proposal.author === agent.id && proposal.state === 'approved',
            ).length
          }
          lastActivity={mine[0]?.createdAt ?? null}
          onOpen={setOpened}
        />
      </li>
    );
  };

  return (
    <>
      <TabsContent value="agents" className="flex flex-col gap-3">
        <AgentIdentityList
          agentsLoaded={agentsLoaded}
          activeAgents={activeAgents}
          revokedAgents={revokedAgents}
          renderCard={cardFor}
          onCreate={() => setCreating(true)}
        />
      </TabsContent>
      <NewAgentDialog open={creating} onOpenChange={setCreating} onCreate={create} />
      <ConnectDialog open={connecting} onOpenChange={setConnecting} />
      {token && (
        <TokenDialog
          token={token}
          agentName={tokenFor || t('agents.fallbackName')}
          onDone={() => {
            setToken('');
            setTokenFor('');
          }}
        />
      )}
      <AgentDialog
        agent={opened}
        events={opened ? agentEvents(opened, events ?? [], proposals) : []}
        proposals={proposals}
        onClose={() => setOpened(null)}
        onConnect={() => {
          setOpened(null);
          setConnecting(true);
        }}
        onRotate={onRotate}
        onRevoke={onRevoke}
      />
    </>
  );
}
