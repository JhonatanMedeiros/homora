import type { RunbookContent } from '@homora/shared';
import { t } from '@/i18n';
import { ContentChanges } from './content-changes';
import { previewOf, type RunbookDraft } from './runbook-editor/index';
import { Section } from './section';

/** What saving the draft would change in an existing runbook. */
export function PendingChanges({ before, draft }: { before: RunbookContent; draft: RunbookDraft }) {
  return (
    <Section title={t('knowledge.changes.title')}>
      <ContentChanges before={before} after={previewOf(draft)} />
    </Section>
  );
}
