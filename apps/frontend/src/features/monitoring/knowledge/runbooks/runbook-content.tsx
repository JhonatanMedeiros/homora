import type { Runbook } from '@homora/contracts';
import type { RunbookContent } from '@homora/shared';
import { t } from '@/i18n/index';
import { SafeMarkdown } from '../markdown';
import { Section } from '../section';

/** What a runbook says, as read by someone about to follow it. */
export function RunbookText({
  content,
  references,
}: {
  content: RunbookContent;
  references: Runbook['references'];
}) {
  return (
    <>
      {content.applicability && (
        <Section title={t('knowledge.runbook.applicability')}>
          <p className="max-w-[75ch] text-sm break-words whitespace-pre-wrap">
            {content.applicability}
          </p>
        </Section>
      )}
      {content.instructions && (
        <Section title={t('knowledge.runbook.instructions')}>
          <SafeMarkdown text={content.instructions} references={references} />
        </Section>
      )}
      {content.steps.length > 0 && (
        <Section title={t('knowledge.runbook.steps')}>
          <ol className="flex list-decimal flex-col gap-3 pl-5">
            {content.steps.map((step) => (
              <li key={step.id}>
                <span className="text-sm font-medium break-words">{step.title}</span>
                {step.detail && <SafeMarkdown text={step.detail} references={references} />}
              </li>
            ))}
          </ol>
        </Section>
      )}
    </>
  );
}
