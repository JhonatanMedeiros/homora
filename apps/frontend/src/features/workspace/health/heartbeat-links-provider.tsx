import type { ReactNode } from 'react';
import { heartbeatRoutes } from '@homora/contracts';
import { useApiQuery } from '@/lib/server-state';
import { t } from '@/i18n/index';
import { HeartbeatLinksContext, type HeartbeatLink } from './heartbeat-links-context';

const EMPTY_LINKS: HeartbeatLink[] = [];

/** One bounded cache subscription feeds every card on the current page. */
export function HeartbeatLinksProvider({ children }: { children: ReactNode }) {
  const query = useApiQuery(heartbeatRoutes.links, undefined, { refetchInterval: 30_000 });
  return (
    <HeartbeatLinksContext.Provider value={query.data ?? EMPTY_LINKS}>
      {query.isLoading && (
        <p role="status" className="text-sm text-muted-foreground">
          {t('heartbeat.linksLoading')}
        </p>
      )}
      {query.isError && (
        <p role="alert" className="text-sm text-destructive">
          {t('heartbeat.linksLoadFailed')}
        </p>
      )}
      {children}
    </HeartbeatLinksContext.Provider>
  );
}
