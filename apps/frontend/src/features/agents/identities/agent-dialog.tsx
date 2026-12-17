import { useState } from 'react';
import { Button } from '@homora/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@homora/ui/tabs';
import { ResponsiveDialog } from '@/components/responsive-dialog';
import type { ActivityEvent } from '@/features/monitoring/activity/index';
import { t } from '@/i18n/index';
import { AutoApprovalSettings } from '../auto-approval-settings';
import { AccessMap } from './access-map-view';
import { AgentActivityPanel } from './agent-activity-panel';
import {
  isWriteScope,
  parseScopes,
  permissionCounts,
  type Agent,
  type Proposal,
} from './agent-model';

type Confirm = 'rotate' | 'revoke' | null;
type DetailTab = 'access' | 'autonomy' | 'activity';

type BodyProps = {
  agent: Agent;
  scopes: string[];
  events: ActivityEvent[];
  proposals: Proposal[];
  onConnect: () => void;
  onConfirmAction: (action: 'rotate' | 'revoke') => void;
};

function AgentDialogBody({
  agent,
  scopes,
  events,
  proposals,
  onConnect,
  onConfirmAction,
}: BodyProps) {
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [tab, setTab] = useState<DetailTab>('access');
  const canAutoApprove = !agent.revokedAt && scopes.some((scope) => isWriteScope(scope));
  const activeTab: DetailTab = tab === 'autonomy' && !canAutoApprove ? 'access' : tab;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <Tabs
        value={activeTab}
        onValueChange={(value) => {
          if (value === 'access' || value === 'autonomy' || value === 'activity') setTab(value);
        }}
        className="flex min-h-0 flex-1 flex-col gap-0"
      >
        <TabsList
          variant="line"
          className="h-auto w-full shrink-0 justify-start overflow-x-auto rounded-none border-b p-0 group-data-[orientation=horizontal]/tabs:h-auto"
        >
          <TabsTrigger
            value="access"
            className="min-h-10 pointer-coarse:min-h-11 flex-none rounded-none px-3 after:bottom-0"
          >
            {t('agents.tab.access')}
            <span className="font-mono text-xs text-muted-foreground tabular-nums">
              {scopes.length}
            </span>
          </TabsTrigger>
          {canAutoApprove && (
            <TabsTrigger
              value="autonomy"
              className="min-h-10 pointer-coarse:min-h-11 flex-none rounded-none px-3 after:bottom-0"
            >
              {t('agents.tab.autonomy')}
            </TabsTrigger>
          )}
          <TabsTrigger
            value="activity"
            className="min-h-10 pointer-coarse:min-h-11 flex-none rounded-none px-3 after:bottom-0"
          >
            {t('agents.tab.activity')}
            {events.length > 0 && (
              <span className="font-mono text-xs text-muted-foreground tabular-nums">
                {events.length}
              </span>
            )}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="access" className="-mx-1 min-h-0 flex-1 overflow-y-auto px-1 pt-4 pb-1">
          <AccessMap scopes={scopes} />
        </TabsContent>

        {canAutoApprove && (
          <TabsContent
            value="autonomy"
            className="-mx-1 min-h-0 flex-1 overflow-y-auto px-1 pt-4 pb-1"
          >
            <AutoApprovalSettings agentId={agent.id} scopes={scopes} />
          </TabsContent>
        )}

        <TabsContent
          value="activity"
          className="-mx-1 min-h-0 flex-1 overflow-y-auto px-1 pt-4 pb-1"
        >
          <AgentActivityPanel agentId={agent.id} events={events} proposals={proposals} />
        </TabsContent>
      </Tabs>

      {!agent.revokedAt && (
        <div className="shrink-0 border-t pt-4">
          {confirm ? (
            <div
              role="alertdialog"
              aria-label={confirmTitle(confirm, agent)}
              className="flex flex-col gap-3 rounded-lg border p-3"
            >
              <p className="font-semibold">{confirmTitle(confirm, agent)}</p>
              <p className="text-sm text-muted-foreground">
                {t(confirm === 'rotate' ? 'agents.rotateBody' : 'agents.revokeBody')}
              </p>
              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <Button
                  type="button"
                  variant="outline"
                  className="w-full sm:w-auto"
                  onClick={() => setConfirm(null)}
                >
                  {t('common.cancel')}
                </Button>
                <Button
                  type="button"
                  variant={confirm === 'revoke' ? 'destructive' : 'default'}
                  className="w-full sm:w-auto"
                  onClick={() => onConfirmAction(confirm)}
                >
                  {t(confirm === 'rotate' ? 'agents.newToken' : 'agents.revokeConfirm')}
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                className="flex-1 sm:flex-none"
                onClick={onConnect}
              >
                {t('agents.howToConnect')}
              </Button>
              <Button
                type="button"
                variant="outline"
                className="flex-1 sm:flex-none"
                onClick={() => setConfirm('rotate')}
              >
                {t('agents.newToken')}
              </Button>
              <Button
                type="button"
                variant="outline"
                className="w-full text-destructive sm:ml-auto sm:w-auto"
                onClick={() => setConfirm('revoke')}
              >
                {t('agents.revoke')}
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/** What an agent can do, what it did lately, and the actions on it. */
export function AgentDialog({
  agent,
  events,
  proposals,
  onClose,
  onConnect,
  onRotate,
  onRevoke,
}: {
  agent: Agent | null;
  /** This agent's audited events, newest first. */
  events: ActivityEvent[];
  proposals: Proposal[];
  onClose: () => void;
  onConnect: () => void;
  onRotate: (agent: Agent) => Promise<void>;
  onRevoke: (agent: Agent) => Promise<void>;
}) {
  const scopes = agent ? parseScopes(agent.scopes) : [];
  const description = agent
    ? `${agent.revokedAt ? t('agents.revoked') : t('agents.active')} · ${t(
        'agents.permissionsSummary',
        permissionCounts(agent),
      )}`
    : undefined;

  const run = (action: 'rotate' | 'revoke') => {
    if (!agent) return;
    onClose();
    void (action === 'rotate' ? onRotate : onRevoke)(agent);
  };

  return (
    <ResponsiveDialog
      open={agent !== null}
      onOpenChange={(open) => !open && onClose()}
      title={agent?.name ?? ''}
      description={description}
      size="form"
    >
      {agent && (
        <AgentDialogBody
          key={agent.id}
          agent={agent}
          scopes={scopes}
          events={events}
          proposals={proposals}
          onConnect={onConnect}
          onConfirmAction={run}
        />
      )}
    </ResponsiveDialog>
  );
}

function confirmTitle(confirm: 'rotate' | 'revoke', agent: Agent) {
  return t(confirm === 'rotate' ? 'agents.rotateTitle' : 'agents.revokeTitle', {
    name: agent.name,
  });
}
