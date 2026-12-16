import { useState } from 'react';
import type { AlertDeliveryEntry } from '@homora/contracts';
import { Badge } from '@homora/ui/badge';
import { Button } from '@homora/ui/button';
import { formatDateTime, t } from '@/i18n/index';
import { alertErrorLabel, alertEventLabel } from '../alert-labels';
import { DeliveryAttempts } from './delivery-attempts';
import { RetryDelivery } from '../retry-delivery';

export function DeliveryRow({ entry }: { entry: AlertDeliveryEntry }) {
  const [expanded, setExpanded] = useState(false);
  const regionId = `delivery-attempts-${entry.id}`;
  return (
    <li className="flex flex-col gap-2 px-4 py-3">
      <div className="flex flex-wrap items-center gap-2">
        <p className="font-medium">
          {entry.kind === 'test' ? t('alertCenter.test') : alertEventLabel(entry.eventType)} ·{' '}
          {entry.serviceName}
        </p>
        <Badge variant="outline">{t(`alertCenter.state.${entry.state}`)}</Badge>
        {entry.kind === 'retry' && <Badge variant="outline">{t('alertCenter.manualRetry')}</Badge>}
      </div>
      <p className="text-sm text-muted-foreground">
        {t('alertCenter.channel', { name: entry.channelName ?? t('alertCenter.unknownChannel') })} ·{' '}
        {t('alertCenter.created', { date: formatDateTime(entry.createdAt) })}
      </p>
      {entry.lastError && (
        <p className="text-sm">
          {t('alertCenter.safeError', { error: alertErrorLabel(entry.lastError) })}
        </p>
      )}
      <div>
        <Button
          variant="outline"
          size="sm"
          aria-expanded={expanded}
          aria-controls={regionId}
          onClick={() => setExpanded(!expanded)}
        >
          {t(expanded ? 'alertCenter.hideAttempts' : 'alertCenter.showAttempts')} ·{' '}
          {t('alertCenter.attempts', { count: entry.attempts })}
        </Button>
      </div>
      <div id={regionId} hidden={!expanded}>
        {expanded && <DeliveryAttempts id={entry.id} />}
      </div>
      {entry.state === 'failed' && entry.kind !== 'test' && (
        <div>
          <RetryDelivery id={entry.id} />
        </div>
      )}
    </li>
  );
}
