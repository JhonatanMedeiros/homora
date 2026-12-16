import type { AlertFollowUp } from '@homora/contracts';
import { Badge } from '@homora/ui/badge';
import { formatDateTime, t, type MessageKey } from '@/i18n/index';
import { alertErrorLabel } from '../alert-labels';

const followUpState: Record<AlertFollowUp['state'], MessageKey> = {
  pending: 'alertCenter.state.pending',
  queued: 'alertCenter.followUp.queued',
  cancelled: 'alertCenter.state.cancelled',
  skipped: 'alertCenter.followUp.skipped',
  delivered: 'alertCenter.followUp.delivered',
  failed: 'alertCenter.state.failed',
  uncertain: 'alertCenter.state.uncertain',
};

export function FollowUpRow({ entry }: { entry: AlertFollowUp }) {
  return (
    <li className="flex flex-col gap-2 px-4 py-3">
      <div className="flex flex-wrap items-center gap-2">
        <p className="font-medium">
          {t(`alertCenter.followUp.${entry.kind}`)} · {entry.serviceName}
        </p>
        <Badge variant="outline">{t(followUpState[entry.state])}</Badge>
      </div>
      <p className="text-sm text-muted-foreground">
        {t('alertCenter.channel', { name: entry.channelName ?? t('alertCenter.unknownChannel') })} ·{' '}
        {t('alertCenter.deadline', { date: formatDateTime(entry.deadlineAt) })}
      </p>
      {entry.state === 'pending' && (
        <p className="text-sm text-muted-foreground">
          {t('alertCenter.nextAttempt', { date: formatDateTime(entry.nextAttemptAt) })}
        </p>
      )}
      {entry.reason && (
        <p className="text-sm">
          {t('alertCenter.safeError', { error: alertErrorLabel(entry.reason) })}
        </p>
      )}
    </li>
  );
}
