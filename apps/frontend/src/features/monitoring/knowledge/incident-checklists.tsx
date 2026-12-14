import { t } from '@/i18n';
import { RunList } from './run-list';
import { RunbookPicker } from './runbook-picker';
import { Section } from './section';

/** What has been followed for this incident, and what else could be. */
export function IncidentChecklists({ incidentId }: { incidentId: number }) {
  return (
    <Section title={t('knowledge.run.title')}>
      <RunList filter={{ incidentId }} />
      <RunbookPicker incidentId={incidentId} />
    </Section>
  );
}
