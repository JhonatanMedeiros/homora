import type { ReactNode } from 'react';
import { Button } from '@homora/ui/button';
import { EmptyNote } from '@/components/empty-note';
import { SectionSkeleton } from '@/components/skeletons';
import { t, type MessageKey } from '@/i18n/index';
import type { useHistoryCursor } from './use-history-cursor';

type Cursor = ReturnType<typeof useHistoryCursor>;
function HistoryPagination({
  cursor,
  next,
  disabled,
}: {
  cursor: Cursor;
  next: number | null;
  disabled: boolean;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      <Button
        variant="outline"
        disabled={!cursor.hasPrevious || disabled}
        onClick={cursor.previous}
      >
        {t('alertCenter.previous')}
      </Button>
      <Button
        variant="outline"
        disabled={next === null || disabled}
        onClick={() => {
          if (next !== null) cursor.next(next);
        }}
      >
        {t('alertCenter.next')}
      </Button>
    </div>
  );
}

export function HistoryFrame({
  pending,
  error,
  retry,
  empty,
  next,
  cursor,
  children,
}: {
  pending: boolean;
  error: boolean;
  retry: () => void;
  empty: MessageKey;
  next: number | null;
  cursor: Cursor;
  children: ReactNode[];
}) {
  return (
    <div className="flex flex-col gap-4">
      {pending && <SectionSkeleton label={t('alertCenter.loading')} />}
      {error && (
        <div role="alert">
          {t('alertCenter.error')}{' '}
          <Button variant="outline" onClick={retry}>
            {t('alertCenter.retry')}
          </Button>
        </div>
      )}
      {!pending &&
        !error &&
        (children.length === 0 ? (
          <EmptyNote>{t(empty)}</EmptyNote>
        ) : (
          <ul className="divide-y overflow-hidden rounded-lg border bg-card">{children}</ul>
        ))}
      {(cursor.hasPrevious || (!error && next !== null)) && (
        <HistoryPagination cursor={cursor} next={error ? null : next} disabled={pending} />
      )}
    </div>
  );
}
