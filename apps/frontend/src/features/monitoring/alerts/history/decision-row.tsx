import type { AlertDecision } from '@homora/contracts';
import { Badge } from '@homora/ui/badge';
import { formatDateTime, t } from '@/i18n/index';
import { alertEventLabel } from '../alert-labels';

export function DecisionRow({ entry }: { entry: AlertDecision }) {
  return (
    <li className="flex flex-col gap-2 px-4 py-3">
      <div className="flex flex-wrap items-center gap-2">
        <p className="font-medium">
          {alertEventLabel(entry.eventType)} · {entry.serviceName}
        </p>
        <Badge variant="outline">{t(`alertCenter.outcome.${entry.outcome}`)}</Badge>
        <Badge variant="outline">{t(`alertCenter.severity.${entry.severity}`)}</Badge>
      </div>
      <p className="text-sm text-muted-foreground">
        {t('alertCenter.created', { date: formatDateTime(entry.createdAt) })} ·{' '}
        {entry.ruleId === null
          ? t('alertCenter.defaultRule')
          : t('alertCenter.rule', { id: entry.ruleId })}
        {entry.silenceId !== null && <> · {t('alertCenter.silence', { id: entry.silenceId })}</>}
      </p>
    </li>
  );
}
