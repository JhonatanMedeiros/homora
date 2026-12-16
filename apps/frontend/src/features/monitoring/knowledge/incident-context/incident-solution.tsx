import { useState } from 'react';
import type { KnowledgeIncident, Resolution } from '@homora/contracts';
import { Button } from '@homora/ui/button';
import { t } from '@/i18n/index';
import { MakeRunbookLink } from '../make-runbook-link';
import { ResolutionForm } from '../resolutions/index';
import { ResolutionRecord } from '../resolutions/index';

/** The recorded solution, or the way to record one once the incident is over. */
export function IncidentSolution({
  incident,
  resolution,
}: {
  incident: KnowledgeIncident;
  resolution: Resolution | null;
}) {
  const [recording, setRecording] = useState(false);
  if (resolution)
    return (
      <ResolutionRecord
        resolution={resolution}
        actions={<MakeRunbookLink resolutionId={resolution.id} />}
        onDeleted={() => {}}
      />
    );
  if (incident.endedAt === null)
    return <p className="text-sm text-muted-foreground">{t('knowledge.incidentOpen')}</p>;
  if (recording)
    return (
      <ResolutionForm
        target={{ incidentId: incident.incidentId }}
        onDone={() => setRecording(false)}
        onCancel={() => setRecording(false)}
      />
    );
  return (
    <>
      <p className="text-sm text-muted-foreground">{t('knowledge.notVerified')}</p>
      <Button type="button" className="self-start" onClick={() => setRecording(true)}>
        {t('knowledge.record')}
      </Button>
    </>
  );
}
