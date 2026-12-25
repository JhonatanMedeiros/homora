import type { Heartbeat } from '@homora/contracts';
import { Button } from '@homora/ui/button';
import { Badge } from '@homora/ui/badge';
import { StatusLight } from '@/components/status-light';
import { LINKED_ROW } from '@/hooks/use-linked-item';
import { formatDateTime, t } from '@/i18n';
import { HeartbeatPlanTrack, HeartbeatRunTrack } from './heartbeat-plan-track';

export type HeartbeatAction =
  | 'edit'
  | 'events'
  | 'incidents'
  | 'maintenance'
  | 'toggle'
  | 'rotate'
  | 'resolve'
  | 'remove';

type Props = {
  heartbeat: Heartbeat;
  busy: boolean;
  onAction: (action: HeartbeatAction, heartbeat: Heartbeat) => void;
};

export function HeartbeatRow(props: Props) {
  return (
    <li
      className={`flex flex-wrap items-start gap-4 p-4 ${LINKED_ROW}`}
      data-heartbeat={props.heartbeat.id}
      tabIndex={-1}
    >
      <HeartbeatFacts heartbeat={props.heartbeat} />
      <HeartbeatActions {...props} />
    </li>
  );
}

function HeartbeatFacts({ heartbeat }: Pick<Props, 'heartbeat'>) {
  const state =
    heartbeat.status === 'healthy'
      ? 'available'
      : heartbeat.status === 'failing'
        ? 'unavailable'
        : heartbeat.status === 'maintenance'
          ? 'maintenance'
          : 'unknown';
  return (
    <div className="flex min-w-0 flex-1 basis-56 flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <span className="break-words font-medium">{heartbeat.name}</span>
        {heartbeat.isPublic && <Badge variant="outline">{t('probes.shared')}</Badge>}
      </div>
      <StatusLight state={state} label={t(`heartbeat.status.${heartbeat.status}`)} />
      {heartbeat.enabled && (
        <>
          <p className="text-sm text-muted-foreground">
            {t('heartbeat.next', { date: formatDateTime(heartbeat.nextAt) })} ·{' '}
            {t('heartbeat.deadline', { date: formatDateTime(heartbeat.nextDeadline) })}
          </p>
          <HeartbeatPlanTrack heartbeat={heartbeat} />
        </>
      )}
      <p className="text-sm text-muted-foreground">
        {t('heartbeat.occurrences', heartbeat.occurrences)}
      </p>
      {heartbeat.conditions.map((condition) => (
        <p
          key={`${condition.kind}:${condition.runId ?? 'standalone'}`}
          className="break-words text-sm text-muted-foreground"
        >
          {t(`heartbeat.condition.${condition.kind}`)}
          {condition.runId ? ` · ${condition.runId}` : ''}
        </p>
      ))}
      <HeartbeatRuns heartbeat={heartbeat} />
      {(heartbeat.conditionsTruncated || heartbeat.runsTruncated) && (
        <p className="text-sm text-muted-foreground">{t('heartbeat.moreConditions')}</p>
      )}
      {heartbeat.requiresToken && (
        <p className="text-sm text-muted-foreground">{t('heartbeat.requiresToken')}</p>
      )}
      {heartbeat.manuallyResolved && (
        <p className="text-sm text-muted-foreground">{t('heartbeat.manualActive')}</p>
      )}
    </div>
  );
}

function HeartbeatRuns({ heartbeat }: Pick<Props, 'heartbeat'>) {
  return (
    <>
      {heartbeat.runs.map((run) => (
        <div key={run.id} className="flex flex-col gap-1">
          <p className="break-words text-sm text-muted-foreground">
            {t('heartbeat.runActive', { id: run.id, date: formatDateTime(run.deadline) })}
          </p>
          <HeartbeatRunTrack run={run} />
        </div>
      ))}
    </>
  );
}

function HeartbeatActions({ heartbeat, busy, onAction }: Props) {
  const action = (kind: HeartbeatAction, label: string) => (
    <Button
      variant="outline"
      size="sm"
      disabled={busy}
      aria-label={`${label}: ${heartbeat.name}`}
      onClick={() => onAction(kind, heartbeat)}
    >
      {label}
    </Button>
  );
  return (
    <div className="flex flex-wrap gap-2">
      {action('events', t('heartbeat.events'))}
      {action('incidents', t('heartbeat.incidents'))}
      {action('maintenance', t('heartbeat.maintenance'))}
      {action('edit', t('common.edit'))}
      {action('toggle', t(heartbeat.enabled ? 'heartbeat.disable' : 'heartbeat.enable'))}
      {heartbeat.conditions.length > 0 &&
        !heartbeat.manuallyResolved &&
        action('resolve', t('heartbeat.resolve'))}
      {action('rotate', t('heartbeat.rotate'))}
      {action('remove', t('common.remove'))}
    </div>
  );
}
