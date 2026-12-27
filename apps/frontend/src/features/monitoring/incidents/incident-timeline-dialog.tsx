import { useState } from 'react';
import { INCIDENT_UPDATES_MAX, type Incident, type IncidentUpdate } from '@homora/shared';
import { Badge } from '@homora/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@homora/ui/dialog';
import { Skeleton } from '@homora/ui/skeleton';
import { formatShortDateTime, t } from '@/i18n';
import { AddUpdateForm } from './add-update-form';
import { DeleteUpdateDialog } from './delete-update-dialog';
import { useIncidentUpdates } from './incident-updates-model';
import { UpdateEntry } from './update-entry';

function MachineEntry({ at, text }: { at: number; text: string }) {
  return (
    <li className="flex flex-wrap items-baseline gap-2 text-sm text-muted-foreground">
      <time className="font-mono" dateTime={new Date(at).toISOString()}>
        {formatShortDateTime(at)}
      </time>
      <span>{text}</span>
    </li>
  );
}

/** What the monitor recorded around what people wrote; updates arrive oldest first. */
function Timeline({
  serviceId,
  incident,
  updates,
  onChanged,
  onDelete,
}: {
  serviceId: number;
  incident: Incident;
  updates: IncidentUpdate[];
  onChanged: () => void;
  onDelete: (update: IncidentUpdate) => void;
}) {
  const machine = incident.origin === 'automatic';
  const { endedAt } = incident;
  const recoveredAfter = (update: IncidentUpdate) => endedAt !== null && update.createdAt > endedAt;
  const toEntry = (update: IncidentUpdate) => (
    <UpdateEntry
      key={update.id}
      serviceId={serviceId}
      update={update}
      onChanged={onChanged}
      onDelete={onDelete}
    />
  );
  return (
    <ol className="flex flex-col gap-3" aria-label={t('incident.updates.title')}>
      {machine && <MachineEntry at={incident.startedAt} text={t('incident.updates.opened')} />}
      {updates.filter((update) => !recoveredAfter(update)).map((update) => toEntry(update))}
      {machine && endedAt !== null && (
        <MachineEntry at={endedAt} text={t('incident.updates.recovered')} />
      )}
      {updates.filter((update) => recoveredAfter(update)).map((update) => toEntry(update))}
    </ol>
  );
}

function TimelineHeader({ incident }: { incident: Incident }) {
  const manual = incident.origin === 'manual';
  return (
    <DialogHeader>
      <DialogTitle className="flex flex-wrap items-center gap-2">
        {t('incident.updates.title')}
        {manual && <Badge variant="outline">{t('incident.reported')}</Badge>}
      </DialogTitle>
      <DialogDescription>
        {t(
          manual ? 'incident.updates.descriptionManual' : 'incident.updates.descriptionAutomatic',
          {
            time: formatShortDateTime(incident.startedAt),
          },
        )}
      </DialogDescription>
    </DialogHeader>
  );
}

/** The loading, error and empty states, the timeline and the form to add an update. */
function TimelineBody({
  serviceId,
  incident,
  state,
  onChanged,
  onDelete,
}: {
  serviceId: number;
  incident: Incident;
  state: ReturnType<typeof useIncidentUpdates>;
  onChanged: () => void;
  onDelete: (update: IncidentUpdate) => void;
}) {
  if (!state) return <Skeleton className="h-24 w-full" />;
  if ('failed' in state)
    return <p className="text-muted-foreground">{t('incident.updates.error')}</p>;
  const { updates } = state;
  const manual = incident.origin === 'manual';
  const stillFailing =
    !manual && incident.endedAt === null && updates.some((u) => u.phase === 'resolved');
  const full = updates.length >= INCIDENT_UPDATES_MAX;
  return (
    <>
      {updates.length === 0 && manual && (
        <p className="text-muted-foreground">{t('incident.updates.none')}</p>
      )}
      {stillFailing && (
        <p className="rounded-md border border-destructive/40 p-3 text-sm">
          {t('incident.updates.stillFailing')}
        </p>
      )}
      <Timeline
        serviceId={serviceId}
        incident={incident}
        updates={updates}
        onChanged={onChanged}
        onDelete={onDelete}
      />
      {full ? (
        <p className="text-muted-foreground">
          {t('incident.updates.full', { max: INCIDENT_UPDATES_MAX })}
        </p>
      ) : (
        <AddUpdateForm serviceId={serviceId} incidentId={incident.id} onAdded={onChanged} />
      )}
    </>
  );
}

type ContentProps = { serviceId: number; incident: Incident; onChanged: () => void };

function TimelineContent({ serviceId, incident, onChanged }: ContentProps) {
  const [version, setVersion] = useState(0);
  const state = useIncidentUpdates(serviceId, incident.id, version);
  const [deleting, setDeleting] = useState<IncidentUpdate | null>(null);
  const changed = () => {
    setVersion((value) => value + 1);
    onChanged();
  };
  return (
    <>
      <TimelineHeader incident={incident} />
      <TimelineBody
        serviceId={serviceId}
        incident={incident}
        state={state}
        onChanged={changed}
        onDelete={setDeleting}
      />
      <DeleteUpdateDialog
        serviceId={serviceId}
        update={deleting}
        onClose={() => setDeleting(null)}
        onDeleted={changed}
      />
    </>
  );
}

/**
 * One incident: what the monitor recorded and what people wrote, oldest first. It stays mounted
 * so that closing it returns focus to the button that opened it.
 */
export function IncidentTimelineDialog({
  incident,
  onClose,
  onCloseAutoFocus,
  ...props
}: Omit<ContentProps, 'incident'> & {
  incident: Incident | null;
  onClose: () => void;
  onCloseAutoFocus?: (event: Event) => void;
}) {
  return (
    <Dialog open={incident !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        onCloseAutoFocus={onCloseAutoFocus}
        className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl"
      >
        {incident && <TimelineContent key={incident.id} incident={incident} {...props} />}
      </DialogContent>
    </Dialog>
  );
}
