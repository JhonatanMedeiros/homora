import { LoaderCircle } from 'lucide-react';
import { toast } from 'sonner';
import {
  alertControls,
  alertDelivery,
  alertFollowUps,
  type AlertIncident,
} from '@homora/contracts';
import { Badge } from '@homora/ui/badge';
import { Button } from '@homora/ui/button';
import { formatDateTime, t } from '@/i18n';
import { api } from '@/lib/api-client';
import { useApiMutation } from '@/lib/server-state';
import { KnowledgeLink } from '../knowledge/knowledge-link';
import { incidentPath } from '../knowledge/paths';

export function AcknowledgeButton({
  id,
  measurement = false,
}: {
  id: number;
  measurement?: boolean;
}) {
  const acknowledge = useApiMutation(
    () =>
      measurement
        ? api.request(alertControls.acknowledgeMeasurement, { params: { id } })
        : api.request(alertControls.acknowledge, { params: { id } }),
    {
      invalidates: [
        alertControls.incidents,
        alertControls.measurementIncidents,
        alertControls.measurementAcknowledgement,
        alertControls.acknowledgement,
        alertDelivery.list,
        alertFollowUps.list,
      ],
      onSuccess: () => {
        toast.success(t('alertCenter.incident.ackSuccess'));
        document.querySelector<HTMLElement>('#alert-incident-filter')?.focus();
      },
    },
  );
  return (
    <div>
      {acknowledge.isError && <p role="alert">{t('alertCenter.incident.ackError')}</p>}
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={acknowledge.isPending}
        onClick={() => acknowledge.mutate()}
      >
        {acknowledge.isPending && (
          <LoaderCircle className="animate-spin" data-icon="inline-start" />
        )}
        {t('alertCenter.incident.acknowledge')}
      </Button>
    </div>
  );
}

export function IncidentRow({ entry }: { entry: AlertIncident }) {
  const status =
    entry.endedAt === null ? (entry.acknowledgement ? 'acknowledged' : 'open') : 'resolved';
  return (
    <li className="flex flex-col gap-2 px-4 py-3">
      <div className="flex flex-wrap items-center gap-2">
        <p className="font-medium">{entry.monitorName}</p>
        <Badge variant="outline">{t(`alertCenter.incident.${status}`)}</Badge>
      </div>
      <p className="text-sm text-muted-foreground">
        {t(`alertCenter.incident.${entry.origin}`)} ·{' '}
        {t('alertCenter.incident.started', { date: formatDateTime(entry.startedAt) })}
      </p>
      {entry.endedAt !== null && (
        <p className="text-sm text-muted-foreground">
          {t('alertCenter.incident.ended', { date: formatDateTime(entry.endedAt) })}
        </p>
      )}
      {entry.acknowledgement && (
        <p className="text-sm text-muted-foreground">
          {t('alertCenter.incident.acknowledgedAt', {
            actor: entry.acknowledgement.actor,
            date: formatDateTime(entry.acknowledgement.acknowledgedAt),
          })}
        </p>
      )}
      <div className="flex flex-wrap items-end gap-2">
        {status === 'open' && <AcknowledgeButton id={entry.id} />}
        <Button asChild variant="outline" size="sm">
          <KnowledgeLink
            to={incidentPath(entry.id)}
            aria-label={t('knowledge.incidentLinkFor', { id: entry.id })}
          >
            {t('knowledge.incidentLink')}
          </KnowledgeLink>
        </Button>
      </div>
    </li>
  );
}
