import { useEffect, useRef } from 'react';
import { LoaderCircle } from 'lucide-react';
import type { AlertRoutingRule, NotificationChannel } from '@homora/contracts';
import { Button } from '@homora/ui/button';
import { t } from '@/i18n/index';
import { RuleEditorFields } from './rule-editor-fields';
import { RuleDiscardDialog } from './rule-discard-dialog';
import { RuleComparison } from './rule-comparison';
import type { SelectorOption } from './selector-fields';
export type { SelectorOption } from './selector-fields';
import { useRuleEditor } from './use-rule-editor';

const NO_RULES: AlertRoutingRule[] = [];
type RuleEditorProps = {
  rule: AlertRoutingRule | null;
  nextPriority: number;
  monitors: SelectorOption[];
  groups: SelectorOption[];
  channels: NotificationChannel[];
  /** The saved rules, which a comparison replaces or extends with this draft. */
  rules?: AlertRoutingRule[];
  onClose: () => void;
};
export function RuleEditor({
  rule,
  nextPriority,
  monitors,
  groups,
  channels,
  rules = NO_RULES,
  onClose,
}: RuleEditorProps) {
  const editor = useRuleEditor(rule, nextPriority, onClose);
  const heading = useRef<HTMLHeadingElement>(null);
  const saveTrigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    heading.current?.focus();
  }, []);
  return (
    <form onSubmit={editor.submit} className="flex flex-col gap-6 rounded-lg border bg-card p-4">
      <h3 ref={heading} tabIndex={-1} className="text-lg font-semibold">
        {t(rule === null ? 'alertRules.add' : 'alertRules.edit')}
      </h3>
      <RuleEditorFields editor={editor} monitors={monitors} groups={groups} channels={channels} />
      <RuleComparison draft={editor.draft} rule={rule} rules={rules} />
      {editor.invalid && <p role="alert">{t('alertRules.invalid')}</p>}
      {editor.save.isError && editor.confirmDiscard === null && (
        <p role="alert">{t(editor.errorKey)}</p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button ref={saveTrigger} type="submit" disabled={editor.save.isPending}>
          {editor.save.isPending && (
            <LoaderCircle className="animate-spin" data-icon="inline-start" />
          )}
          {t('alertRules.save')}
        </Button>
        <Button type="button" variant="outline" disabled={editor.save.isPending} onClick={onClose}>
          {t('alertRules.cancel')}
        </Button>
      </div>
      <RuleDiscardDialog
        editor={editor}
        restoreFocus={(event) => {
          event.preventDefault();
          saveTrigger.current?.focus();
        }}
      />
    </form>
  );
}
