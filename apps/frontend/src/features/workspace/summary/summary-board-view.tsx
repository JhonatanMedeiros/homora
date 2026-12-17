import { useRef } from 'react';
import { toast } from 'sonner';
import type { SummaryDesktopItem, SummaryPhoneItem } from '@homora/shared';
import { ExpiredToggle } from '@/features/workspace/widgets/index';
import type { usePageWidgets } from '@/features/workspace/widgets/index';
import {
  isUnchanged,
  lostSettings,
  restoreDefault,
  savedItems,
  startDraft,
  toChange,
} from './draft';
import { CustomizeButton, SummaryBoardAlerts } from './summary-board-parts';
import type { SummaryContent } from './summary-content';
import { resolveItems, summaryEntries } from './summary-entries';
import { SummaryColumn } from './summary-column';
import { SummaryGrid } from './summary-grid';
import { ConfirmDeletion, SummaryToolbar } from './summary-toolbar';
import type { useSummaryDraft } from './use-summary-draft';
import type { useSummaryLayouts } from './use-summary-layout';
import { t } from '@/i18n';

/** The loaded widgets of a page in their arrangement, and the toolbar that edits them. */
export function SummaryBoardView({
  pageId,
  pageName,
  tone,
  phone,
  content,
  store,
  editor,
  widgets,
}: {
  pageId: number;
  pageName: string | undefined;
  tone: string | number;
  phone: boolean;
  content: SummaryContent | null;
  store: ReturnType<typeof useSummaryLayouts>;
  editor: ReturnType<typeof useSummaryDraft>;
  widgets: ReturnType<typeof usePageWidgets>;
}) {
  const stored = store.layouts?.find((layout) => layout.pageId === pageId) ?? null;
  const draft = editor.current;
  const editing = draft !== null;
  const customizeButton = useRef<HTMLButtonElement>(null);
  const source = draft ? draft.items : savedItems(stored, phone);
  const items = resolveItems(source, phone, widgets.current);
  const byId = new Map(widgets.current.map((widget) => [widget.id, widget]));
  const onPage = widgets.all.filter((widget) => widget.pageId === pageId);

  const entries = summaryEntries({
    items,
    widgets,
    content,
    editing,
    phone,
    onRemove: editor.remove,
  });

  const leave = () => {
    editor.leave();
    // The toolbar that held the focus is gone.
    window.setTimeout(() => customizeButton.current?.focus());
  };
  const done = async (confirmed = false) => {
    if (!draft) return;
    if (isUnchanged(draft, stored)) return leave();
    // A widget someone set up cannot be added back as it was: ask before it is deleted.
    const lost = lostSettings(draft, onPage).map((widget) => widgets.nameOf(widget));
    if (lost.length > 0 && !confirmed) return editor.setConfirming(lost.join(', '));
    editor.setSaving(true);
    const result = await store.save(pageId, toChange(draft, stored, new Set(byId.keys())));
    if (result.ok) {
      if (draft.add.length > 0 || draft.remove.length > 0)
        await widgets.reload().catch(() => toast.error(t('pageWidgets.loadFailed')));
      toast.success(t('summarygrid.saved'));
      return leave();
    }
    // Keep the work; a further "Done" replaces what is on the server now.
    editor.setSaving(false);
    editor.setError(result.message);
    const [layouts] = await Promise.all([store.reload(), widgets.reload().catch(() => {})]);
    if (layouts) {
      const revision = layouts.find((layout) => layout.pageId === pageId)?.revision ?? 0;
      editor.edit((current) => ({ ...current, revision }));
    }
  };

  // Without the saved arrangement or all the widgets, saving would forget places.
  const cannotEdit = store.failed || widgets.loadFailed;

  return (
    <div data-summary-tone={tone} className="motion-group flex min-w-0 flex-col gap-3">
      {draft ? (
        <SummaryToolbar
          phone={phone}
          full={widgets.full}
          saving={editor.saving}
          removing={draft.remove.length > 0}
          error={editor.error}
          onAdd={widgets.openAdd}
          onRestore={() => editor.edit((current) => restoreDefault(current, onPage))}
          onCancel={leave}
          onDone={() => void done()}
        />
      ) : (
        <CustomizeButton
          pageId={pageId}
          pageName={pageName}
          buttonRef={customizeButton}
          disabled={cannotEdit}
          onClick={() => editor.start(startDraft(pageId, phone, stored))}
        />
      )}
      <SummaryBoardAlerts
        storeFailed={store.failed}
        onStoreRetry={() => void store.reload()}
        widgets={widgets}
      />
      {entries.length === 0 && !widgets.loadFailed && content !== null && (
        <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
          {t('summarygrid.empty')}
        </p>
      )}
      {phone ? (
        <SummaryColumn
          entries={entries}
          items={items as SummaryPhoneItem[]}
          editing={editing}
          onChange={editor.arrange}
        />
      ) : (
        <SummaryGrid
          entries={entries}
          items={items as SummaryDesktopItem[]}
          widgets={widgets.current}
          editing={editing}
          onChange={editor.arrange}
        />
      )}
      <ExpiredToggle widgets={widgets} />
      <ConfirmDeletion
        names={editor.confirming}
        onCancel={() => editor.setConfirming(null)}
        onConfirm={() => {
          editor.setConfirming(null);
          void done(true);
        }}
      />
      {widgets.dialogs}
    </div>
  );
}
