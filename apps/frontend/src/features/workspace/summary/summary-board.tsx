import { usePageWidgets } from '@/features/workspace/widgets/index';
import { SectionSkeleton } from '@/components/skeletons';
import type { SummaryContent } from '@/features/workspace/summary/summary-content';
import { useSummaryDraft } from '@/features/workspace/summary/use-summary-draft';
import { useSummaryLayouts } from '@/features/workspace/summary/use-summary-layout';
import { SummaryBoardView } from '@/features/workspace/summary/summary-board-view';
import { usePageLook, type PageRow } from '@/features/workspace/home-pages/index';
import { t } from '@/i18n';

type Props = {
  pageId: number;
  pages: PageRow[];
  groups: { name: string; pageId: number | null }[];
  /** One column, with its own order and only reordering, removing and adding. */
  phone: boolean;
  /** What the Summary's own widgets show; null while there is no service to speak of. */
  content: SummaryContent | null;
  openMonitor: (id: number, hasService: boolean, isHeartbeat?: boolean) => void;
};

/** The widgets of a page in the arrangement saved for it, and the editor of both. */
export function SummaryBoard({ pageId, pages, groups, phone, content, openMonitor }: Props) {
  const { tone } = usePageLook(pageId);
  const store = useSummaryLayouts();
  const editor = useSummaryDraft(pageId, phone);
  const widgets = usePageWidgets({
    pageId,
    pages,
    groups,
    layout: 'grid',
    openMonitor,
    summary: true,
    edits: editor.widgetEdits,
  });

  // The widgets are the page: nothing is drawn before they and their places are known.
  if (!pageId || widgets.loading || (store.layouts === null && !store.failed))
    return <SectionSkeleton label={t('common.loading')} />;

  return (
    <SummaryBoardView
      tone={tone}
      pageName={pages.find((page) => page.id === pageId)?.name}
      pageId={pageId}
      phone={phone}
      content={content}
      store={store}
      editor={editor}
      widgets={widgets}
    />
  );
}
