import { t } from '@/i18n/index';
import { RunList } from '../runs/index';
import { RunbookPicker } from '../runbooks/index';
import { RunbookSuggestions } from '../runbooks/index';
import { Section } from '../section';

/** What has been followed for this incident, and what else could be. */
export function IncidentChecklists({ incidentId }: { incidentId: number }) {
  return (
    <Section title={t('knowledge.run.title')}>
      <RunList filter={{ incidentId }} />
      <RunbookSuggestions incidentId={incidentId} />
      <RunbookPicker incidentId={incidentId} />
    </Section>
  );
}
