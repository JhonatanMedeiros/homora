import type { Run } from '@homora/contracts';
import { t } from '@/i18n/index';
import { SafeMarkdown } from '../markdown';
import { RunStepItem } from './run-step';
import { Section } from '../section';

/** The text of the revision the run follows, and its steps to tick. */
export function RunBody({ run }: { run: Run }) {
  return (
    <>
      {run.content.instructions && (
        <Section title={t('knowledge.runbook.instructions')}>
          <SafeMarkdown text={run.content.instructions} references={run.references} />
        </Section>
      )}
      {run.content.steps.length > 0 && (
        <Section title={t('knowledge.runbook.steps')}>
          <ol className="flex flex-col divide-y">
            {run.content.steps.map((step) => (
              <RunStepItem key={step.id} run={run} step={step} />
            ))}
          </ol>
        </Section>
      )}
    </>
  );
}
