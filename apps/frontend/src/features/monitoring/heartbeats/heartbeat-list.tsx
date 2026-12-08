import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from '@homora/ui/empty';
import { FormError } from '@/components/form-error';
import { SectionSkeleton } from '@/components/skeletons';
import { t } from '@/i18n';
import { HeartbeatRow } from './heartbeat-row';
import type { useHeartbeatsController } from './use-heartbeats-controller';
import type { ReactNode } from 'react';
import type { useHeartbeatQuery } from './use-heartbeat-query';

type Controller = ReturnType<typeof useHeartbeatsController>;
export function HeartbeatList({
  query,
  add,
  controller,
}: {
  query: ReturnType<typeof useHeartbeatQuery>;
  add: ReactNode;
  controller: Controller;
}) {
  return (
    <>
      <FormError>{query.isError ? t('heartbeat.loadFailed') : ''}</FormError>
      {query.isLoading && <SectionSkeleton label={t('common.loading')} />}
      {query.data &&
        (query.data.length === 0 ? (
          <Empty className="border border-dashed">
            <EmptyHeader>
              <EmptyTitle>{t('heartbeat.empty')}</EmptyTitle>
              <EmptyDescription>{t('heartbeat.emptyHint')}</EmptyDescription>
            </EmptyHeader>
            <EmptyContent>{add}</EmptyContent>
          </Empty>
        ) : (
          <ul className="flex flex-col divide-y rounded-xl border bg-card">
            {query.data.map((heartbeat) => (
              <HeartbeatRow
                key={heartbeat.id}
                heartbeat={heartbeat}
                busy={controller.busy}
                onAction={controller.action}
              />
            ))}
          </ul>
        ))}
    </>
  );
}
