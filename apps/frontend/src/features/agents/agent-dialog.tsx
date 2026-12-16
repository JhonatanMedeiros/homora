import { useState } from 'react';
import { Link } from 'react-router';
import { Button } from '@homora/ui/button';
import { ResponsiveDialog } from '@/components/responsive-dialog';
import { eventTitleKey, type ActivityEvent } from '@/features/monitoring/activity/activity-model';
import { formatAgo, t } from '@/i18n';
import { AutoApprovalSettings } from './auto-approval-settings';
import { isWriteScope, parseScopes, type Agent, type Proposal } from './agent-model';
import { AccessMap } from './access-map-view';
import { AgentUsage } from './agent-usage';

type Confirm = 'rotate' | 'revoke' | null;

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
  const [confirm, setConfirm] = useState<Confirm>(null);
  const scopes = agent ? parseScopes(agent.scopes) : [];
  const close = () => {
    setConfirm(null);
    onClose();
  };
  const run = (action: (agent: Agent) => Promise<void>) => {
    if (!agent) return;
    close();
    void action(agent);
  };
  return (
    <ResponsiveDialog
      open={agent !== null}
      onOpenChange={(open) => !open && close()}
      title={agent?.name ?? ''}
      description={agent?.revokedAt ? t('agents.revoked') : t('agents.active')}
    >
      {agent && (
        <div className="flex flex-col gap-5">
          <AccessMap scopes={scopes} />
          {!agent.revokedAt && scopes.some((scope) => isWriteScope(scope)) && (
            <AutoApprovalSettings agentId={agent.id} scopes={scopes} />
          )}
          <AgentUsage agentId={agent.id} proposals={proposals} />
          <section className="flex flex-col gap-2">
            <h3 className="text-sm font-semibold">{t('agents.recentActivity')}</h3>
            {events.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t('agents.activityEmpty')}</p>
            ) : (
              <ul className="flex flex-col gap-1.5 text-sm">
                {events.slice(0, 5).map((event) => (
                  <li key={event.id} className="flex justify-between gap-3">
                    <span>{t(eventTitleKey(event))}</span>
                    <span className="shrink-0 text-muted-foreground">
                      {formatAgo(event.createdAt)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <Link to="/manage/activity" className="w-fit text-sm underline underline-offset-4">
              {t('agents.activityAll')}
            </Link>
          </section>
          {!agent.revokedAt &&
            (confirm ? (
              <div
                role="alertdialog"
                aria-label={confirmTitle(confirm, agent)}
                className="flex flex-col gap-3 rounded-lg border p-3"
              >
                <p className="font-semibold">{confirmTitle(confirm, agent)}</p>
                <p className="text-sm text-muted-foreground">
                  {t(confirm === 'rotate' ? 'agents.rotateBody' : 'agents.revokeBody')}
                </p>
                <div className="flex justify-end gap-2">
                  <Button type="button" variant="outline" onClick={() => setConfirm(null)}>
                    {t('common.cancel')}
                  </Button>
                  <Button
                    type="button"
                    variant={confirm === 'revoke' ? 'destructive' : 'default'}
                    onClick={() => run(confirm === 'rotate' ? onRotate : onRevoke)}
                  >
                    {t(confirm === 'rotate' ? 'agents.newToken' : 'agents.revokeConfirm')}
                  </Button>
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="outline" onClick={onConnect}>
                  {t('agents.howToConnect')}
                </Button>
                <Button type="button" variant="outline" onClick={() => setConfirm('rotate')}>
                  {t('agents.newToken')}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="text-destructive sm:ml-auto"
                  onClick={() => setConfirm('revoke')}
                >
                  {t('agents.revoke')}
                </Button>
              </div>
            ))}
        </div>
      )}
    </ResponsiveDialog>
  );
}

function confirmTitle(confirm: 'rotate' | 'revoke', agent: Agent) {
  return t(confirm === 'rotate' ? 'agents.rotateTitle' : 'agents.revokeTitle', {
    name: agent.name,
  });
}
