import { Card, CardContent, CardHeader, CardTitle } from '@homora/ui/card';
import { useId, type ReactNode } from 'react';
import { LoadErrorAlert } from '@/components/load-error-alert';
import { SectionSkeleton } from '@/components/skeletons';
import { ApiError } from '@/lib/api-client';
import { t } from '@/i18n';

/** A titled block of a record, with its own actions. */
export function Section({
  title,
  actions,
  children,
}: {
  title: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <section aria-labelledby={id}>
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
          <CardTitle id={id} role="heading" aria-level={2}>
            {title}
          </CardTitle>
          {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
        </CardHeader>
        <CardContent className="flex flex-col gap-3">{children}</CardContent>
      </Card>
    </section>
  );
}

type Query<T> = {
  data: T | undefined;
  isError: boolean;
  error: Error | null;
  refetch: () => unknown;
};

/** The loading and failure states of a read, then its content. */
export function Loaded<T>({
  query,
  failure,
  gone,
  children,
}: {
  query: Query<T>;
  /** Names what failed, where one screen reads more than one thing. */
  failure?: string;
  /** Said when the record no longer exists: a printed label outlives it. */
  gone?: string;
  children: (data: T) => ReactNode;
}) {
  if (gone && query.error instanceof ApiError && query.error.status === 404)
    return <p role="status">{gone}</p>;
  if (query.data !== undefined) return <>{children(query.data)}</>;
  if (query.isError)
    return (
      <LoadErrorAlert
        message={failure ?? t('inventory.loadError')}
        onRetry={() => void query.refetch()}
      />
    );
  return <SectionSkeleton label={t('common.loading')} />;
}

/** Label and value pairs; an empty value is left out rather than shown blank. */
export function Details({ items }: { items: readonly (readonly [string, ReactNode])[] }) {
  return (
    <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
      {items
        .filter(([, value]) => value !== '' && value !== null && value !== undefined)
        .map(([label, value]) => (
          <div key={label} className="min-w-0">
            <dt className="text-sm text-muted-foreground">{label}</dt>
            <dd className="break-words">{value}</dd>
          </div>
        ))}
    </dl>
  );
}
