import type { RefObject } from 'react';
import { PageLookMenu } from './page-look-menu';
import { Image, SlidersHorizontal } from 'lucide-react';
import { Alert, AlertDescription } from '@homora/ui/alert';
import { Button } from '@homora/ui/button';
import { t } from '@/i18n';
import type { usePageWidgets } from '@/features/workspace/widgets/index';
import { usePageLook } from '../home-pages/index';
import { PageSkyline } from './page-skyline';
import { TOOLBAR_BUTTON } from './summary-toolbar';

/** Starts editing the arrangement of the page. */
export function CustomizeButton({
  pageId,
  pageName,
  buttonRef,
  disabled,
  onClick,
}: {
  pageId: number;
  pageName: string | undefined;
  buttonRef: RefObject<HTMLButtonElement | null>;
  disabled: boolean;
  onClick: () => void;
}) {
  const { look, Icon, tone, variant, update } = usePageLook(pageId);
  const illustrated = look.shown;
  return (
    <div
      data-page-tone={tone}
      data-intensity={look.intensity}
      className={
        illustrated
          ? 'summary-landscape relative isolate flex flex-wrap items-start justify-between gap-2 overflow-hidden rounded-xl px-4 pt-3 pb-24 md:min-h-36 md:flex-col md:justify-center md:gap-3 md:px-6 md:py-4'
          : 'flex flex-wrap items-center justify-between gap-2'
      }
    >
      {illustrated && <PageSkyline pageId={pageId} variant={variant} />}
      <div className="relative min-w-0 max-w-full md:max-w-[45%]">
        <h2 className={illustrated && pageName ? 'text-sm font-medium' : 'text-2xl'}>
          {t('nav.summary')}
        </h2>
        {illustrated && pageName && (
          <p className="mt-1 text-3xl font-semibold tracking-tight wrap-anywhere md:text-4xl">
            {Icon && <Icon className="mr-2 inline-block size-6" aria-hidden="true" />}
            {pageName}
          </p>
        )}
      </div>
      <div className="relative flex items-center gap-1 rounded-lg bg-card/95">
        <PageLookMenu pageId={pageId} />
        <Button
          type="button"
          size="icon-sm"
          variant="ghost"
          className="pointer-coarse:size-11"
          aria-label={t('summarygrid.landscape')}
          title={t('summarygrid.landscape')}
          aria-pressed={illustrated}
          onClick={() => {
            update({ shown: !illustrated });
          }}
        >
          <Image />
        </Button>
        <Button
          ref={buttonRef}
          type="button"
          variant="ghost"
          size="sm"
          className={`text-muted-foreground ${TOOLBAR_BUTTON}`}
          disabled={disabled}
          onClick={onClick}
        >
          <SlidersHorizontal />
          {t('summarygrid.customize')}
        </Button>
      </div>
    </div>
  );
}

/** Why the arrangement or the widgets could not be loaded, with the way to try again. */
export function SummaryBoardAlerts({
  storeFailed,
  onStoreRetry,
  widgets,
}: {
  storeFailed: boolean;
  onStoreRetry: () => void;
  widgets: ReturnType<typeof usePageWidgets>;
}) {
  return (
    <>
      {storeFailed && (
        <Alert variant="destructive">
          <AlertDescription>
            {t('summarygrid.loadFailed')}
            <Button type="button" variant="link" onClick={() => onStoreRetry()}>
              {t('summarygrid.retry')}
            </Button>
          </AlertDescription>
        </Alert>
      )}
      {widgets.loadFailed ? (
        <Alert variant="destructive">
          <AlertDescription>
            {t('pageWidgets.loadFailed')}
            <Button
              type="button"
              variant="link"
              onClick={() => void widgets.reload().catch(() => {})}
            >
              {t('summarygrid.retry')}
            </Button>
          </AlertDescription>
        </Alert>
      ) : (
        widgets.error && (
          <p role="alert" className="text-sm text-destructive">
            {widgets.error}
          </p>
        )
      )}
    </>
  );
}
