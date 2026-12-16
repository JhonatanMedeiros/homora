import type { Runbook, RunbookFields } from '@homora/contracts';
import type { DraftStep } from './runbook-editor/index';

/** What the editor holds before it is saved. */
export type RunbookDraft = {
  title: string;
  purpose: string;
  applicability: string;
  instructions: string;
  steps: DraftStep[];
  monitorIds: number[];
};

export const EMPTY_DRAFT: RunbookDraft = {
  title: '',
  purpose: '',
  applicability: '',
  instructions: '',
  steps: [],
  monitorIds: [],
};

export const draftOf = ({ content, monitors }: Runbook): RunbookDraft => ({
  ...content,
  steps: content.steps.map((step) => ({ ...step, key: step.id })),
  monitorIds: monitors.map((monitor) => monitor.id),
});

export const fieldsOf = (draft: RunbookDraft, sourceResolutionId?: number): RunbookFields => ({
  content: {
    title: draft.title.trim(),
    purpose: draft.purpose.trim(),
    applicability: draft.applicability.trim(),
    instructions: draft.instructions,
    steps: draft.steps.map(({ id, title, detail }) => ({
      ...(id === undefined ? {} : { id }),
      title: title.trim(),
      detail,
    })),
  },
  monitorIds: draft.monitorIds,
  ...(sourceResolutionId === undefined ? {} : { sourceResolutionId }),
});

/** The text as it would be saved, to compare with what is there. */
export const previewOf = (draft: RunbookDraft) => {
  const { content } = fieldsOf(draft);
  return {
    ...content,
    steps: content.steps.map(({ id, title, detail }) => ({ id: id ?? '', title, detail })),
  };
};
