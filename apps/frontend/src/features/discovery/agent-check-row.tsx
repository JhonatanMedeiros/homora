import { Badge } from '@homora/ui/badge';
import { Button } from '@homora/ui/button';
import { Spinner } from '@homora/ui/spinner';
import { StatusLight } from '@/components/status-light';
import { formatDateTime, t } from '@/i18n';
import type { ServiceStatus } from '@/lib/services';
import { describeStatus } from '@/lib/status-text';
import type { AgentCheck } from './push-source-model';

/** The latest result while it is current; anything older says why there is none. */
function currentResult(check: AgentCheck) {
  const result = check.lastResult;
  if (!check.reported) return { status: undefined, detail: t('agentChecks.dropped') };
  if (!result) return { status: undefined, detail: t('agentChecks.noResult') };
  if (result.stale) return { status: undefined, detail: t('agentChecks.stale') };
  const status: ServiceStatus = {
    status: result.status,
    reason: result.reason as ServiceStatus['reason'],
    lastAttempt: new Date(result.receivedAt).toISOString(),
    httpStatus: result.httpStatus,
    latencyMs: result.latencyMs,
  };
  return { status, detail: formatDateTime(result.receivedAt) };
}

export function AgentCheckRow({
  check,
  adding,
  disabled,
  onAccept,
}: {
  check: AgentCheck;
  adding: boolean;
  disabled: boolean;
  onAccept: () => void;
}) {
  const { status, detail } = currentResult(check);
  const view = describeStatus(status, false, { checkType: check.type });
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 p-3" data-agent-check={check.key}>
      <StatusLight state={view.state} blocked={view.blocked} label={view.label} />
      <div className="min-w-0 flex-1 basis-48">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium break-words">{check.name}</span>
          <Badge variant="secondary">{t(`check.type.${check.type}`)}</Badge>
        </div>
        <p className="font-mono text-sm text-muted-foreground tabular-nums">
          {check.key} · {t('agentChecks.every', { seconds: check.interval })}
        </p>
        <p className="text-sm text-muted-foreground">
          {status ? `${view.label} · ${detail}` : detail}
        </p>
      </div>
      {check.monitorId === null ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={disabled || !check.reported}
          aria-label={t('agentChecks.addLabel', { name: check.name })}
          onClick={onAccept}
        >
          {adding && <Spinner />}
          {t('agentChecks.add')}
        </Button>
      ) : (
        <Badge variant="outline">{t('agentChecks.added')}</Badge>
      )}
    </li>
  );
}
