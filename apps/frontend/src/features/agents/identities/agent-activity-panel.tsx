import { Link } from 'react-router';
import { eventTitleKey, type ActivityEvent } from '@/features/monitoring/activity/index';
import { formatAgo, t } from '@/i18n/index';
import type { Proposal } from './agent-model';
import { AgentUsage } from './agent-usage';

/** Usage counts and recent audited events for a single agent. */
export function AgentActivityPanel({
  agentId,
  events,
  proposals,
}: {
  agentId: string;
  events: ActivityEvent[];
  proposals: Proposal[];
}) {
  return (
    <div className="flex flex-col gap-5">
      <AgentUsage agentId={agentId} proposals={proposals} />
      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold">{t('agents.recentActivity')}</h3>
        {events.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t('agents.activityEmpty')}</p>
        ) : (
          <ul className="divide-y rounded-lg border text-sm">
            {events.slice(0, 5).map((event) => (
              <li key={event.id} className="flex justify-between gap-3 px-3 py-2">
                <span className="min-w-0">{t(eventTitleKey(event))}</span>
                <span className="shrink-0 font-mono text-xs text-muted-foreground tabular-nums">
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
    </div>
  );
}
