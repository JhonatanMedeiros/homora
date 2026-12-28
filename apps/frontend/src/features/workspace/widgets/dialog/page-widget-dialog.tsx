import { ResponsiveDialog } from '@/components/responsive-dialog';
import { compatibleConnections } from '../gallery/index';
import { useOpenerFocus } from '@/hooks/use-opener-focus';
import { WidgetGallery } from '../gallery/index';
import { WidgetDialogFooter } from './widget-dialog-footer';
import { WidgetDialogPreview } from './widget-dialog-preview';
import { WidgetFields } from './widget-dialog-fields';
import { WidgetHost } from '../widget-host';
import { getWidgetUI } from '@/lib/widget-ui';
import type { Connection } from '@/features/integrations/connections/index';
import type { PageRow } from '@/features/workspace/home-pages/index';
import { t, tOr } from '@/i18n/index';
import { resolveWidget } from '@homora/integrations';
import type { WidgetSize } from '@homora/widgets';

export type WidgetDraft = {
  id: number | null;
  pageId: number;
  type: string;
  name: string;
  config: unknown;
  connectionId: number | null;
  size: WidgetSize;
};

type Props = {
  /** `null` closes the dialog. A new widget without a `chosen` kind starts on the gallery. */
  draft: WidgetDraft | null;
  chosen: boolean;
  connections: Connection[];
  pages: PageRow[];
  /** Offer the widgets only the Summary draws. */
  summary?: boolean;
  /** Types already on the page. */
  present?: Set<string>;
  /** A widget with nothing to set up was chosen. */
  onPickReady?: (type: string) => void;
  groups?: { name: string; pageId: number | null }[];
  busy: boolean;
  error: string;
  onChange: (draft: WidgetDraft) => void;
  onChoose: (chosen: boolean) => void;
  onSubmit: () => void;
  onClose: () => void;
};

/** Add flow: a searchable gallery first, then the options with a live preview. Editing skips the gallery. */
function DialogContents({
  draft,
  chosen,
  connections,
  pages,
  summary,
  present,
  onPickReady,
  groups,
  busy,
  error,
  onChange,
  onChoose,
  onSubmit,
  onClose,
}: Props) {
  const restoreFocus = useOpenerFocus(draft !== null);
  const gallery = draft !== null && draft.id === null && !chosen;
  const pageName = pages.find((page) => page.id === draft?.pageId)?.name ?? '';
  const entry = draft ? getWidgetUI(draft.type) : undefined;
  const sizes = (draft && resolveWidget(draft.type)?.sizes) || ['normal'];
  const definition = draft && resolveWidget(draft.type);
  const connectedModule = Boolean(entry && definition?.source?.contract.startsWith('integration:'));
  const compatible = connectedModule ? compatibleConnections(definition!.source, connections) : [];
  const Editor = entry?.Editor;
  const Preview = entry?.Preview;
  const parsedConfig = !gallery && draft && entry ? entry.parse(draft.config) : null;
  const canSubmitConfig = !draft || !entry?.canSubmit || entry.canSubmit(draft.config);
  // An integration widget has no screen of its own; its connection is what there is to preview.
  const hasPreview = entry
    ? Boolean(Preview || entry.View)
    : typeof draft?.connectionId === 'number';
  const kindName =
    draft?.connectionId === null || draft?.connectionId === undefined
      ? entry
        ? tOr(entry.name, entry.name)
        : (draft?.type ?? '')
      : (connections.find((connection) => connection.id === draft.connectionId)?.name ??
        draft.type);
  const pick = (connection: Connection | null, type: string) => {
    if (!draft) return;
    if (!connection && resolveWidget(type)?.summaryOnly) return onPickReady?.(type);
    onChange({
      ...draft,
      type: connection?.type ?? type,
      config: connection ? {} : (getWidgetUI(type)?.defaultConfig ?? {}),
      connectionId: connection?.id ?? null,
      size: 'normal',
    });
    onChoose(true);
  };
  return (
    <ResponsiveDialog
      open={draft !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      size="gallery"
      onCloseAutoFocus={restoreFocus}
      title={gallery ? t('pageWidgets.add') : draft?.id ? t('pageWidgets.edit') : kindName}
      description={
        gallery
          ? t('pageWidgets.pick', { page: pageName })
          : draft?.id
            ? kindName
            : t('pageWidgets.willAdd', { page: pageName })
      }
    >
      {draft && gallery && <WidgetGallery {...{ summary, present, connections }} onPick={pick} />}
      {draft && !gallery && (
        <form
          className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto pr-1"
          onSubmit={(event) => {
            event.preventDefault();
            if (canSubmitConfig) onSubmit();
          }}
        >
          {error && canSubmitConfig && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <div
            className={
              hasPreview
                ? draft.size === 'wide'
                  ? 'grid gap-4 md:grid-cols-[1fr_24rem]'
                  : 'grid gap-4 md:grid-cols-[1fr_18rem]'
                : 'flex flex-col gap-4'
            }
          >
            <WidgetFields
              draft={draft}
              sizes={sizes}
              connections={connectedModule ? compatible : null}
              Editor={Editor}
              pages={pages}
              onChange={onChange}
            />
            {hasPreview && (
              <WidgetDialogPreview
                draft={draft}
                entry={entry}
                parsedConfig={parsedConfig}
                groups={groups}
                pages={pages}
              />
            )}
          </div>
          <WidgetDialogFooter
            adding={draft.id === null}
            canSubmit={
              !busy &&
              !(connectedModule && !compatible.some((item) => item.id === draft.connectionId)) &&
              canSubmitConfig
            }
            onBack={() => onChoose(false)}
            onClose={onClose}
          />
        </form>
      )}
    </ResponsiveDialog>
  );
}

export function PageWidgetDialog(props: Props) {
  return (
    <WidgetHost groups={props.groups} pages={props.pages} connectionId={props.draft?.connectionId}>
      <DialogContents {...props} />
    </WidgetHost>
  );
}
