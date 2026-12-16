import type { RefObject } from 'react';
import { CheckCheck } from 'lucide-react';
import { Alert, AlertDescription } from '@homora/ui/alert';
import { Badge } from '@homora/ui/badge';
import { Button } from '@homora/ui/button';
import { Empty, EmptyDescription, EmptyHeader } from '@homora/ui/empty';
import { Spinner } from '@homora/ui/spinner';
import { RowListSkeleton } from '@/components/skeletons';
import { t } from '@/i18n/index';

/** The title with the number of unread notifications, and the button that reads them all. */
export function AlertsHeader({
  heading,
  unread,
  disabled,
  marking,
  onReadAll,
}: {
  heading: RefObject<HTMLHeadingElement | null>;
  unread: number | undefined;
  disabled: boolean;
  marking: boolean;
  onReadAll: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-2 border-b py-2 pr-2 pl-4">
      <div className="flex min-w-0 items-center gap-2">
        <h2 ref={heading} tabIndex={-1} className="font-semibold">
          {t('bell.title')}
        </h2>
        {!!unread && <Badge variant="secondary">{t('bell.unreadCount', { count: unread })}</Badge>}
      </div>
      <Button variant="ghost" size="sm" disabled={disabled} onClick={onReadAll}>
        {marking ? <Spinner /> : <CheckCheck aria-hidden="true" />}
        <span className="max-sm:sr-only">{t('bell.readAll')}</span>
      </Button>
    </div>
  );
}

/** Why the notifications could not be loaded or changed, with the way to try again. */
export function AlertsError({ error, onRetry }: { error: 'load' | 'action'; onRetry: () => void }) {
  return (
    <Alert variant="destructive" className="mb-1.5">
      <AlertDescription>
        {t(error === 'action' ? 'bell.actionError' : 'bell.error')}
      </AlertDescription>
      <Button variant="outline" size="sm" onClick={() => onRetry()}>
        {t('bell.retry')}
      </Button>
    </Alert>
  );
}

/** What the list shows before there is anything in it. */
export function AlertsEmpty({ loading, empty }: { loading: boolean; empty: boolean }) {
  return (
    <>
      {loading && <RowListSkeleton label={t('bell.loading')} rows={2} />}
      {empty && (
        <Empty>
          <EmptyHeader>
            <EmptyDescription>{t('bell.empty')}</EmptyDescription>
          </EmptyHeader>
        </Empty>
      )}
    </>
  );
}
