import type { RefObject } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import { Alert, AlertDescription } from '@homora/ui/alert';
import { Button } from '@homora/ui/button';
import { t } from '@/i18n';
import type { usePageWidgets } from '@/features/workspace/widgets/use-page-widgets';
import { TOOLBAR_BUTTON } from './summary-toolbar';

/** Starts editing the arrangement of the page. */
export function CustomizeButton({
  buttonRef,
  disabled,
  onClick,
}: {
  buttonRef: RefObject<HTMLButtonElement | null>;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <div className="-my-2 flex items-center justify-between gap-2">
      <h2 className="text-2xl">{t('nav.summary')}</h2>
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
