import {
  IncidentActions,
  IncidentStateBadges,
} from '@/features/monitoring/incidents/incident-row-parts';
import { TableCell, TableRow } from '@homora/ui/table';
import { cn } from '@homora/ui/lib/utils';
import { formatShortDateTime, t } from '@/i18n/index';
import { formatDuration, reasonText } from '@/lib/failure-text';

import { type ServiceDetailView } from './service-detail-model';

type Incident = NonNullable<ServiceDetailView['shown']>[number];

/** One incident: when, how long, why, its state and what can be done with it. */
export function IncidentRow({ item, screen }: { item: Incident; screen: ServiceDetailView }) {
  const { now, setTimelineId, setInvestigationId } = screen;
  return (
    <TableRow className="align-top">
      <TableCell className="font-mono">{formatShortDateTime(item.startedAt)}</TableCell>
      <TableCell className="font-mono max-sm:hidden">
        {item.endedAt === null ? t('uptime.none') : formatShortDateTime(item.endedAt)}
      </TableCell>
      <TableCell className={cn('font-mono', item.endedAt === null && 'text-destructive')}>
        {formatDuration((item.endedAt ?? now) - item.startedAt)}
        {item.endedAt === null && '…'}
      </TableCell>
      <TableCell className="whitespace-normal">
        {reasonText(item.reason, item.httpStatus)}
        {item.origin !== 'manual' && (
          <div className="text-xs text-muted-foreground">
            {t('detail.incidents.checks', { count: item.failedChecks })}
          </div>
        )}
      </TableCell>
      <TableCell>
        <IncidentStateBadges incident={item} />
      </TableCell>
      <TableCell>
        <IncidentActions
          incident={item}
          onUpdates={() => setTimelineId(item.id)}
          onInvestigate={() => setInvestigationId(item.id)}
        />
      </TableCell>
    </TableRow>
  );
}
