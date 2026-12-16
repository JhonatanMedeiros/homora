import { Link } from 'react-router';
import { useContext } from 'react';
import { t } from '@/i18n/index';
import { HeartbeatLinksContext } from './heartbeat-links-context';

/** Heartbeat state is displayed independently from the service's active check. */
export function HeartbeatCardIndicator({ serviceId }: { serviceId: number }) {
  const links = useContext(HeartbeatLinksContext);
  const items = links.filter((item) => item.serviceId === serviceId);
  if (items.length === 0) return null;
  return (
    <div className="relative z-10 flex min-w-0 flex-col gap-1 text-xs text-muted-foreground">
      <span>{t('heartbeat.cardLabel')}</span>
      <ul className="m-0 flex list-none flex-col gap-1 p-0">
        {items.slice(0, 3).map((item) => (
          <li key={item.id} className="break-words">
            {item.name}: {t(`heartbeat.status.${item.status}`)}
          </li>
        ))}
      </ul>
      {items.length > 3 && <span>{t('heartbeat.cardMore', { count: items.length - 3 })}</span>}
      <Link
        to="/manage/heartbeats"
        className="inline-flex min-h-11 w-fit items-center rounded-sm px-2 underline focus-visible:ring-2 focus-visible:ring-ring"
      >
        {t('heartbeat.title')}
      </Link>
    </div>
  );
}
