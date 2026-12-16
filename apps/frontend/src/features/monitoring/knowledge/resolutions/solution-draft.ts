import type { Resolution, Runbook } from '@homora/contracts';
import { KNOWLEDGE_LIMITS } from '@homora/shared';
import { t } from '@/i18n/index';
import { failureText } from '../labels';
import { draftOf, EMPTY_DRAFT, type RunbookDraft } from '../runbook-editor/index';

export const SOLUTION_PARTS = ['diagnosis', 'solution', 'prevention'] as const;
export type SolutionPart = (typeof SOLUTION_PARTS)[number];

const HEADINGS = {
  diagnosis: 'knowledge.diagnosisShort',
  solution: 'knowledge.solution',
  prevention: 'knowledge.preventionShort',
} as const;

/** Only the parts the operator picked, each under its own heading. */
const chosenText = (resolution: Resolution, parts: readonly SolutionPart[]) =>
  SOLUTION_PARTS.filter((part) => parts.includes(part) && resolution[part])
    .map((part) => `## ${t(HEADINGS[part])}\n\n${resolution[part]}`)
    .join('\n\n');

/**
 * A draft to review: a new runbook, or the given one with the chosen text added at the end.
 * Nothing else from the incident is carried over.
 */
export function solutionDraft(
  resolution: Resolution,
  parts: readonly SolutionPart[],
  runbook: Runbook | null,
): RunbookDraft {
  const text = chosenText(resolution, parts);
  const base = runbook ? draftOf(runbook) : EMPTY_DRAFT;
  const monitorId = resolution.monitor.id;
  const monitorIds =
    monitorId === null || base.monitorIds.includes(monitorId)
      ? base.monitorIds
      : [...base.monitorIds, monitorId];
  const about = `${resolution.monitor.name}: ${failureText(resolution)}`;
  return {
    ...base,
    title: runbook ? base.title : about.slice(0, KNOWLEDGE_LIMITS.title),
    applicability: runbook ? base.applicability : about,
    instructions: [base.instructions, text].filter(Boolean).join('\n\n'),
    monitorIds,
  };
}
