import { Check } from 'lucide-react';
import { Button } from '@homora/ui/button';
import { Badge } from '@homora/ui/badge';
import { Spinner } from '@homora/ui/spinner';
import { cn } from '@homora/ui/lib/utils';
import type { InboxItem as Item } from '@homora/contracts';
import { StatusLight } from '@/components/status-light';
import { t } from '@/i18n/index';
import { formatWhen } from './notification-time';
import { formatDuration, reasonText } from '@/lib/failure-text';

export function NotificationRow({
  item,
  busy,
  pressed,
  onOpen,
  onRead,
}: {
  item: Item;
  busy: boolean;
  pressed: boolean;
  onOpen: (serviceId: number) => void;
  onRead: () => void;
}) {
  const measurement = item.kind.startsWith('measurement');
  const capacity = item.kind.startsWith('capacity-');
  const down = item.kind.endsWith('down');
  const unread = item.readAt === null;
  const name = measurement
    ? item.serviceName
      ? t('bell.agent', { name: item.serviceName })
      : t('bell.monitoring')
    : item.serviceName;
  const details = [
    !measurement && !capacity && item.serviceId === null ? t('bell.removed') : null,
    item.endedAt === null
      ? null
      : t('bell.duration', { duration: formatDuration(item.endedAt - item.startedAt) }),
    capacity && item.reason === 'cpu' ? t('bell.capacityCpu') : null,
    capacity && item.reason === 'memory' ? t('bell.capacityMemory') : null,
    capacity && item.reason === 'disk' ? t('bell.capacityDisk') : null,
    item.reason && !measurement && !capacity ? reasonText(item.reason, item.httpStatus) : null,
  ]
    .filter((value): value is string => !!value)
    .join(' · ');
  const body = (
    <>
      <span className="flex items-baseline justify-between gap-2">
        <span className="flex min-w-0 items-baseline gap-1.5">
          <span className={cn('truncate text-sm', unread ? 'font-semibold' : 'font-normal')}>
            {unread && <span className="sr-only">{t('bell.unread')}: </span>}
            {name}
          </span>
          {item.probe && <Badge variant="outline">{t('bell.probe')}</Badge>}
        </span>
        <time
          dateTime={new Date(item.confirmedAt).toISOString()}
          className="shrink-0 font-mono text-xs font-normal text-muted-foreground"
        >
          {formatWhen(item.confirmedAt)}
        </time>
      </span>
      <span className="flex flex-wrap items-center gap-x-2 text-sm font-normal text-muted-foreground">
        <StatusLight
          state={
            capacity
              ? item.kind === 'capacity-critical'
                ? 'unavailable'
                : item.kind === 'capacity-attention'
                  ? 'degraded'
                  : 'available'
              : measurement && down
                ? 'unknown'
                : down
                  ? 'unavailable'
                  : 'available'
          }
          label={t(
            capacity
              ? item.kind === 'capacity-critical'
                ? 'bell.capacityCritical'
                : item.kind === 'capacity-attention'
                  ? 'bell.capacityAttention'
                  : 'bell.capacityNormal'
              : measurement
                ? down
                  ? 'bell.stateMeasurementDown'
                  : 'bell.stateMeasurementUp'
                : down
                  ? 'bell.stateDown'
                  : 'bell.stateUp',
          )}
        />
        {details && <span>{details}</span>}
      </span>
      {measurement && (
        <span className="text-sm font-normal text-muted-foreground">
          {t('bell.measurementNote')}
        </span>
      )}
    </>
  );
  const bodyClass = 'flex min-w-0 flex-1 flex-col gap-1 px-2.5 py-2 text-left';
  return (
    <li className={cn('group flex items-center gap-1 rounded-lg pr-1', unread && 'bg-primary/10')}>
      {!measurement && !capacity && item.serviceId !== null ? (
        <Button
          variant="ghost"
          className={cn(
            bodyClass,
            'h-auto min-h-11 items-stretch whitespace-normal hover:bg-accent',
          )}
          onClick={() => onOpen(item.serviceId!)}
        >
          {body}
        </Button>
      ) : (
        <div className={bodyClass}>{body}</div>
      )}
      {unread && (
        <Button
          variant="ghost"
          size="icon-sm"
          disabled={busy}
          aria-label={t('bell.readService', { service: name })}
          title={t('bell.read')}
          className="pointer-fine:opacity-0 pointer-fine:group-focus-within:opacity-100 pointer-fine:group-hover:opacity-100"
          onClick={onRead}
        >
          {pressed ? <Spinner /> : <Check aria-hidden="true" />}
        </Button>
      )}
    </li>
  );
}
