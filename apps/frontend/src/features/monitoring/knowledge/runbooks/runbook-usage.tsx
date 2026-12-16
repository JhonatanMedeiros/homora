import type { Runbook } from '@homora/contracts';
import { RUN_RESULTS } from '@homora/shared';
import { formatShortDateTime, t } from '@/i18n/index';
import { RunList } from '../runs/index';
import { Section } from '../section';
import { StartChecklist } from '../runs/index';

/** How often the procedure was followed, when last and how it went. */
export function RunbookUsage({ runbook }: { runbook: Runbook }) {
  return (
    <Section
      title={t('knowledge.run.title')}
      actions={
        runbook.archivedAt === null && (
          <StartChecklist runbookId={runbook.id} title={runbook.title} />
        )
      }
    >
      {runbook.lastRunAt !== null && (
        <p className="text-sm text-muted-foreground">
          {t('knowledge.run.usage', {
            count: runbook.runCount,
            time: formatShortDateTime(runbook.lastRunAt),
          })}{' '}
          {RUN_RESULTS.map(
            (result) =>
              `${t(`knowledge.run.result.${result}`)}: ${String(runbook.outcomes[result])}`,
          ).join(' · ')}
        </p>
      )}
      <RunList filter={{ runbookId: runbook.id }} />
    </Section>
  );
}
