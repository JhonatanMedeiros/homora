import { Plus } from 'lucide-react';
import { MAX_WIDGETS_PER_PAGE } from '@homora/shared';
import { Button } from '@homora/ui/button';
import { t } from '@/i18n';

import { Options, usePageWidgets } from './use-page-widgets';
/** The button that reveals widgets that chose to hide themselves, such as finished countdowns. */
export function ExpiredToggle({ widgets }: { widgets: ReturnType<typeof usePageWidgets> }) {
  if (widgets.hiddenCount === 0) return null;
  return (
    <Button type="button" variant="ghost" className="self-start" onClick={widgets.toggleHidden}>
      {widgets.showHidden
        ? t('pageWidgets.hideExpired')
        : t('pageWidgets.showExpired', { count: widgets.hiddenCount })}
    </Button>
  );
}

type Props = Omit<Options, 'summary' | 'edits' | 'layout'> & {
  layout?: 'strip' | 'rail';
  /** The "Add widget" tile; phones show it only while organizing. */
  showAdd?: boolean;
};

/** Widgets of a page. Plain information by default; the controls appear in the card menu. */
export function PageWidgets({ showAdd = true, ...options }: Props) {
  const widgets = usePageWidgets(options);
  if (!options.pageId) return null;
  return (
    <>
      <PageWidgetList widgets={widgets} layout={options.layout} showAdd={showAdd} />
      {widgets.dialogs}
    </>
  );
}

/**
 * The cards of a page from a controller the caller keeps, so they can move around the view without
 * reading everything again. The caller renders `widgets.dialogs` somewhere that stays mounted.
 */
export function PageWidgetList({
  widgets,
  layout = 'strip',
  showAdd = true,
}: {
  widgets: ReturnType<typeof usePageWidgets>;
  layout?: 'strip' | 'rail';
  showAdd?: boolean;
}) {
  const { current, loading, error, full, openAdd, dragId, setDropAt, dropHere } = widgets;
  return (
    <section aria-label={t('pageWidgets.title')} className="flex flex-col gap-3">
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      {loading && (
        <p role="status" className="text-sm text-muted-foreground">
          {t('common.loading')}
        </p>
      )}
      {!loading && (
        <div
          className={
            layout === 'rail' ? 'flex flex-col gap-3' : 'grid gap-3 sm:grid-cols-2 lg:grid-cols-3'
          }
          onDragLeave={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDropAt(null);
          }}
        >
          <div role={current.length > 0 ? 'list' : undefined} className="contents">
            {current.map((item, index) => widgets.card(item, index))}
          </div>
          {full ? (
            <p className="flex min-h-24 items-center justify-center rounded-md border border-dashed p-3 text-center text-sm text-muted-foreground">
              {t('pageWidgets.limit', { max: MAX_WIDGETS_PER_PAGE })}
            </p>
          ) : showAdd ? (
            <Button
              type="button"
              variant="outline"
              className="h-auto min-h-24 border-dashed text-muted-foreground"
              onClick={openAdd}
              onDragOver={(event) => {
                if (dragId === null) return;
                event.preventDefault();
                setDropAt(current.length);
              }}
              onDrop={(event) => {
                event.preventDefault();
                dropHere();
              }}
            >
              <Plus />
              {t('pageWidgets.addTile')}
            </Button>
          ) : null}
        </div>
      )}
      <ExpiredToggle widgets={widgets} />
    </section>
  );
}
