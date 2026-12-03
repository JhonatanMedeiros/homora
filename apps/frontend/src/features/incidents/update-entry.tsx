import { toast } from 'sonner';
import { useState, type FormEvent } from 'react';
import type { IncidentUpdate } from '@homora/shared';
import { Badge } from '@homora/ui/badge';
import { Button } from '@homora/ui/button';
import { Spinner } from '@homora/ui/spinner';
import { formatShortDateTime, t } from '@/i18n';
import { authorLabel, editUpdate, type UpdateDraft } from './incident-updates-model';
import { PhaseBadge } from './phase-badge';
import { UpdateFields } from './update-fields';

function UpdateMeta({ update }: { update: IncidentUpdate }) {
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <PhaseBadge phase={update.phase} />
      <time
        className="font-mono text-muted-foreground"
        dateTime={new Date(update.createdAt).toISOString()}
      >
        {formatShortDateTime(update.createdAt)}
      </time>
      <span className="text-muted-foreground">{authorLabel(update)}</span>
      <Badge variant="outline">
        {update.isPublic ? t('incident.updates.public') : t('incident.updates.private')}
      </Badge>
      {update.editedAt !== null && (
        <span className="text-xs text-muted-foreground">
          {t('incident.updates.edited', { time: formatShortDateTime(update.editedAt) })}
        </span>
      )}
    </div>
  );
}

/** Changes the text and visibility of an update; its phase and time stay. */
function EditUpdateForm({
  serviceId,
  update,
  onDone,
  onSaved,
}: {
  serviceId: number;
  update: IncidentUpdate;
  onDone: () => void;
  onSaved: () => void;
}) {
  const [draft, setDraft] = useState<UpdateDraft>(update);
  const [saving, setSaving] = useState(false);
  async function save(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    try {
      const { message, isPublic } = draft;
      await editUpdate(serviceId, update.incidentId, update.id, { message, isPublic });
      toast.success(t('incident.updates.saved'));
      onDone();
      onSaved();
    } catch (failure) {
      toast.error(failure instanceof Error ? failure.message : t('incident.updates.addError'));
    } finally {
      setSaving(false);
    }
  }
  return (
    <form className="flex flex-col gap-3" onSubmit={(event) => void save(event)}>
      <UpdateFields idPrefix={`incident-edit-${update.id}`} draft={draft} onChange={setDraft} />
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="outline" onClick={onDone}>
          {t('common.cancel')}
        </Button>
        <Button type="submit" disabled={saving || draft.message.trim() === ''}>
          {saving && <Spinner />}
          {saving ? t('incident.updates.saving') : t('incident.updates.save')}
        </Button>
      </div>
    </form>
  );
}

function UpdateActions({
  update,
  onEdit,
  onDelete,
}: {
  update: IncidentUpdate;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const time = formatShortDateTime(update.createdAt);
  return (
    <div className="flex flex-wrap gap-2">
      <Button
        variant="outline"
        size="sm"
        aria-label={t('incident.updates.editFor', { time })}
        onClick={onEdit}
      >
        {t('incident.updates.edit')}
      </Button>
      {update.deletable ? (
        <Button
          variant="outline"
          size="sm"
          aria-label={t('incident.updates.deleteFor', { time })}
          onClick={onDelete}
        >
          {t('incident.updates.delete')}
        </Button>
      ) : (
        <span className="self-center text-xs text-muted-foreground">
          {t('incident.updates.locked')}
        </span>
      )}
    </div>
  );
}

/** One update in the timeline: what was written, by whom, and its actions. */
export function UpdateEntry({
  serviceId,
  update,
  onChanged,
  onDelete,
}: {
  serviceId: number;
  update: IncidentUpdate;
  onChanged: () => void;
  onDelete: (update: IncidentUpdate) => void;
}) {
  const [editing, setEditing] = useState(false);
  return (
    <li className="flex flex-col gap-2 rounded-md border p-3">
      <UpdateMeta update={update} />
      {editing ? (
        <EditUpdateForm
          serviceId={serviceId}
          update={update}
          onDone={() => setEditing(false)}
          onSaved={onChanged}
        />
      ) : (
        <>
          {/* Plain text: line breaks kept, never rendered as markup. */}
          <p className="break-words whitespace-pre-wrap">{update.message}</p>
          <UpdateActions
            update={update}
            onEdit={() => setEditing(true)}
            onDelete={() => onDelete(update)}
          />
        </>
      )}
    </li>
  );
}
