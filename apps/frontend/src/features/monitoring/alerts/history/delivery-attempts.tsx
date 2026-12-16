import { alertDelivery } from '@homora/contracts';
import { Button } from '@homora/ui/button';
import { SectionSkeleton } from '@/components/skeletons';
import { formatDateTime, t } from '@/i18n/index';
import { useApiQuery } from '@/lib/server-state';
import { alertErrorLabel } from '../alert-labels';

export function DeliveryAttempts({ id }: { id: number }) {
  const query = useApiQuery(alertDelivery.attempts, { params: { id } });
  if (query.isPending) return <SectionSkeleton label={t('alertCenter.loading')} />;
  if (query.isError)
    return (
      <div role="alert">
        {t('alertCenter.attemptError')}{' '}
        <Button variant="outline" onClick={() => void query.refetch()}>
          {t('alertCenter.retry')}
        </Button>
      </div>
    );
  if (query.data.length === 0) return <p>{t('alertCenter.noAttempts')}</p>;
  return (
    <ol className="flex flex-col gap-2">
      {query.data.map((attempt) => (
        <li key={attempt.id} className="text-sm text-muted-foreground">
          {formatDateTime(attempt.attemptedAt)} · {t(`alertCenter.state.${attempt.result}`)}
          {attempt.error && <> · {alertErrorLabel(attempt.error)}</>}
        </li>
      ))}
    </ol>
  );
}
