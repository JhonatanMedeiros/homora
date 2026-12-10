import type { NotificationChannel } from '@homora/contracts';
import { RuleBasicFields } from './rule-basic-fields';
import { RuleScheduleFields } from './rule-schedule-fields';
import { RuleStepFields } from './rule-step-fields';
import type { SelectorOption } from './selector-fields';
import type { useRuleEditor } from './use-rule-editor';

export function RuleEditorFields({
  editor,
  monitors,
  groups,
  channels,
}: {
  editor: ReturnType<typeof useRuleEditor>;
  monitors: SelectorOption[];
  groups: SelectorOption[];
  channels: NotificationChannel[];
}) {
  return (
    <fieldset disabled={editor.save.isPending} className="flex flex-col gap-6">
      <RuleBasicFields
        draft={editor.draft}
        onChange={editor.setDraft}
        monitors={monitors}
        groups={groups}
        channels={channels}
      />
      <RuleScheduleFields draft={editor.draft} onChange={editor.setDraft} />
      <RuleStepFields draft={editor.draft} channels={channels} onChange={editor.setDraft} />
    </fieldset>
  );
}
