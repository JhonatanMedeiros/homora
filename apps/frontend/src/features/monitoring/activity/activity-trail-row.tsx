import { Link } from 'react-router';
import { Badge } from '@homora/ui/badge';
import { cn } from '@homora/ui/lib/utils';
import { t } from '@/i18n';
import { formatEventTime, nodeDotClass } from './activity-burst';
import { eventTitleKey, type ActivityEvent } from './activity-model';

function actorName(event: ActivityEvent) {
  if (event.actor.type === 'anonymous') return t('activity.actorAnonymous');
  if (event.actor.type === 'system') return t('activity.actorSystem');
  if (event.actor.name) return event.actor.name;
  return event.actor.type === 'agent'
    ? t('activity.actorAgentUnknown')
    : t('activity.actorUnknown');
}

/** Context line. A failed sign-in only has an address and an attempt count. */
function detailLine(event: ActivityEvent) {
  if (event.action === 'login' && event.outcome === 'failure') {
    const count = Number(event.detail);
    return [
      event.ipAddress,
      Number.isInteger(count) && count > 0 ? t('activity.attempts', { count }) : null,
    ];
  }
  if (event.action === 'password-change' && event.detail === 'revoked-others')
    return [t('activity.revokedOthers'), event.ipAddress];
  return [event.detail, event.ipAddress];
}

function outcomeTextClass(outcome: ActivityEvent['outcome']) {
  return outcome === 'success'
    ? 'text-success'
    : outcome === 'failure'
      ? 'text-destructive'
      : 'text-muted-foreground';
}

export function TrailEventRow({
  event,
  nested = false,
}: {
  event: ActivityEvent;
  nested?: boolean;
}) {
  const details = detailLine(event)
    .filter((part): part is string => typeof part === 'string' && part !== '')
    .join(' · ');
  return (
    <li className={cn('relative pl-6', nested ? 'py-2' : 'py-3')}>
      <span
        aria-hidden="true"
        className={cn(
          'absolute top-4 left-0 size-2.5 -translate-x-1/2 rounded-full ring-2 ring-card',
          nodeDotClass(event.outcome),
        )}
      />
      <div className="flex flex-col gap-1 md:flex-row md:items-center md:gap-4">
        <div className="flex items-center gap-2 md:w-28 md:shrink-0">
          <span className={cn('text-xs font-medium', outcomeTextClass(event.outcome))}>
            {t(`activity.outcome.${event.outcome}`)}
          </span>
          <Badge variant="outline" className="md:hidden">
            {t(`activity.chip.${event.kind}`)}
          </Badge>
          <span className="ml-auto font-mono text-xs text-muted-foreground tabular-nums md:hidden">
            {formatEventTime(event.createdAt)}
          </span>
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium">{t(eventTitleKey(event))}</p>
          <p className="font-mono text-xs break-words text-muted-foreground">{details}</p>
          {event.proposalId && (
            <Link
              to="/manage/agents"
              className="text-xs text-accent-text underline-offset-4 hover:underline"
            >
              {t('activity.viewProposal')}
            </Link>
          )}
        </div>
        <Badge variant="outline" className="hidden md:inline-flex">
          {t(`activity.chip.${event.kind}`)}
        </Badge>
        <p className="text-xs text-muted-foreground md:w-36 md:shrink-0 md:text-foreground">
          <span className="md:hidden">{t('activity.by', { actor: actorName(event) })}</span>
          <span className="hidden md:inline">{actorName(event)}</span>
        </p>
        <span className="hidden w-16 shrink-0 text-right font-mono text-xs whitespace-nowrap text-muted-foreground tabular-nums md:block">
          {formatEventTime(event.createdAt)}
        </span>
      </div>
    </li>
  );
}
