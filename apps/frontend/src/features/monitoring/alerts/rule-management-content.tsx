import { useRef, useState } from 'react';
import { LoaderCircle } from 'lucide-react';
import type { AlertRoutingRule, NotificationChannel } from '@homora/contracts';
import { Button } from '@homora/ui/button';
import { EmptyNote } from '@/components/empty-note';
import { t } from '@/i18n';
import { RuleEditor, type SelectorOption } from './rule-editor/index';
import { RuleRow } from './rule-row';
import { RuleSimulation } from './rule-simulation';
import { AlertTransfer } from './alert-transfer';

type Editor = { kind: 'new' } | { kind: 'edit'; rule: AlertRoutingRule } | null;
type Props = {
  rules: AlertRoutingRule[];
  channels: NotificationChannel[];
  monitors: SelectorOption[];
  groups: SelectorOption[];
  onRefresh: () => void;
  refreshing: boolean;
};
function nextPriority(rules: AlertRoutingRule[]) {
  const highest = rules.reduce((value, rule) => Math.max(value, rule.priority), 0);
  if (Number.isSafeInteger(highest + 10)) return highest + 10;
  const used = new Set(rules.map((rule) => rule.priority));
  let next = 0;
  while (used.has(next)) next++;
  return next;
}
function RuleListing({
  rules,
  channels,
  monitors,
  groups,
  disabled,
  onEdit,
}: Omit<Props, 'onRefresh' | 'refreshing'> & {
  disabled: boolean;
  onEdit: (rule: AlertRoutingRule, button: HTMLButtonElement) => void;
}) {
  return rules.length === 0 ? (
    <EmptyNote>{t('alertRules.empty')}</EmptyNote>
  ) : (
    <ul className="divide-y overflow-hidden rounded-lg border bg-card">
      {rules.map((rule) => (
        <RuleRow
          key={rule.id}
          rule={rule}
          disabled={disabled}
          monitors={monitors}
          groups={groups}
          channels={channels}
          onEdit={onEdit}
        />
      ))}
    </ul>
  );
}
function useEditorState() {
  const [editor, setEditor] = useState<Editor>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  function closeEditor() {
    setEditor(null);
    requestAnimationFrame(() => {
      if (triggerRef.current?.isConnected) triggerRef.current.focus();
      else document.querySelector<HTMLElement>('#alert-rule-add')?.focus();
    });
  }
  function openNew(button: HTMLButtonElement) {
    triggerRef.current = button;
    setEditor({ kind: 'new' });
  }
  function openEdit(rule: AlertRoutingRule, button: HTMLButtonElement) {
    triggerRef.current = button;
    setEditor({ kind: 'edit', rule });
  }
  return { editor, openNew, openEdit, closeEditor };
}

function RuleToolbar({
  disabled,
  refreshing,
  onRefresh,
  onNew,
}: {
  disabled: boolean;
  refreshing: boolean;
  onRefresh: () => void;
  onNew: (button: HTMLButtonElement) => void;
}) {
  return (
    <div>
      <Button
        id="alert-rule-add"
        variant="outline"
        disabled={disabled}
        onClick={(event) => onNew(event.currentTarget)}
      >
        {t('alertRules.add')}
      </Button>
      <Button variant="ghost" disabled={disabled || refreshing} onClick={onRefresh}>
        {refreshing && <LoaderCircle className="animate-spin" data-icon="inline-start" />}
        {t('alertRules.refresh')}
      </Button>
    </div>
  );
}
export function RuleManagementContent({
  rules,
  channels,
  monitors,
  groups,
  onRefresh,
  refreshing,
}: Props) {
  const { editor, openNew, openEdit, closeEditor } = useEditorState();
  return (
    <section aria-labelledby="alert-rules-title" className="flex flex-col gap-5">
      <h2 id="alert-rules-title" className="text-lg font-semibold">
        {t('alertRules.title')}
      </h2>
      <p className="text-sm text-muted-foreground">{t('alertRules.hint')}</p>
      <RuleToolbar
        disabled={editor !== null}
        refreshing={refreshing}
        onRefresh={onRefresh}
        onNew={openNew}
      />
      {editor && (
        <RuleEditor
          key={editor.kind === 'new' ? 'new' : editor.rule.id}
          rule={editor.kind === 'new' ? null : editor.rule}
          nextPriority={nextPriority(rules)}
          monitors={monitors}
          groups={groups}
          channels={channels}
          rules={rules}
          onClose={closeEditor}
        />
      )}
      <RuleListing
        rules={rules}
        monitors={monitors}
        groups={groups}
        channels={channels}
        disabled={editor !== null}
        onEdit={openEdit}
      />
      <RuleSimulation
        key={JSON.stringify(rules)}
        rules={rules}
        monitors={monitors}
        groups={groups}
        channels={channels}
      />
      <AlertTransfer monitors={monitors} groups={groups} channels={channels} />
    </section>
  );
}
