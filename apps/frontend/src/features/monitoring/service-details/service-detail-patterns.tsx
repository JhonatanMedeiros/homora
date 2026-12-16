import { CERT_WARNING_DAYS } from '@homora/shared';
import { Badge } from '@homora/ui/badge';
import { Skeleton } from '@homora/ui/skeleton';
import { cn } from '@homora/ui/lib/utils';
import { formatDateTime, t } from '@/i18n/index';
import { reasonText } from '@/lib/failure-text';
import { Panel, HeatMap, Legend } from '@/features/monitoring/service-details/detail-parts';
import { DAY, HEAT_CLASS } from '@/features/monitoring/service-details/detail-format';

import { type ServiceDetailView } from './service-detail-model';

/** Whether the TLS certificate is valid, and until when. */
function CertificateExpiry({ expiresAt, now }: { expiresAt: number; now: number }) {
  const days = Math.ceil((expiresAt - now) / DAY);
  const expired = days < 0;
  const soon = !expired && days <= CERT_WARNING_DAYS;
  return (
    <>
      <Badge variant={expired ? 'destructive' : soon ? 'warning' : 'success'}>
        {t(expired ? 'detail.cert.expired' : soon ? 'detail.cert.expiring' : 'detail.cert.valid')}
      </Badge>
      <span className="font-mono text-[0.8125rem]">
        {expired
          ? t('detail.cert.expiredOn', {
              date: formatDateTime(expiresAt),
            })
          : t('detail.cert.expires', {
              days,
              date: formatDateTime(expiresAt),
            })}
      </span>
    </>
  );
}

/** Ninety days of availability, one square a day. */
function HeatPanel({ screen }: { screen: ServiceDetailView }) {
  const { now, detail } = screen;
  return (
    <Panel
      title={t('detail.heat.title')}
      actions={
        <Legend>
          <span className="ml-auto flex items-center gap-1.5">
            {t('detail.heat.less')}
            {(['down', 'warn', 'high', 'full'] as const).map((level) => (
              <i
                key={level}
                aria-hidden="true"
                className={cn('size-3 rounded-[3px]', HEAT_CLASS[level])}
              />
            ))}
            {t('detail.heat.more')}
          </span>
        </Legend>
      }
    >
      {detail.insights ? (
        <HeatMap insights={detail.insights} now={now} />
      ) : detail.insightsFailed ? (
        <p className="text-muted-foreground">{t('detail.loadError')}</p>
      ) : (
        <Skeleton className="h-40 w-full" />
      )}
    </Panel>
  );
}

/** Why the checks failed, and the certificate. */
function ReasonsPanel({ screen }: { screen: ServiceDetailView }) {
  const { now, detail, status, shares } = screen;
  return (
    <Panel title={t('detail.reasons.title')}>
      {!detail.insights && !detail.insightsFailed && <Skeleton className="h-32 w-full" />}
      {detail.insightsFailed && <p className="text-muted-foreground">{t('detail.loadError')}</p>}
      {detail.insights && shares.length === 0 && (
        <p className="text-muted-foreground">{t('detail.reasons.none')}</p>
      )}
      {shares.length > 0 && (
        <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
          {shares.map((share) => (
            <li
              key={share.key}
              className="grid grid-cols-[minmax(0,9.5rem)_1fr_3rem] items-center gap-2.5 text-[0.8125rem]"
            >
              <span className="truncate">{reasonText(share.reason, share.httpStatus)}</span>
              <span className="h-2 overflow-hidden rounded-full bg-muted">
                <b
                  className="block h-full rounded-full bg-primary"
                  style={{ width: `${share.pct}%` }}
                />
              </span>
              <span className="text-right font-mono">{share.pct}%</span>
            </li>
          ))}
        </ul>
      )}
      {typeof status?.certExpiresAt === 'number' && (
        <dl className="m-0 mt-2 grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-2 border-t pt-3.5 text-sm">
          <dt className="text-muted-foreground">{t('detail.cert.title')}</dt>
          <dd className="m-0 flex flex-wrap items-center gap-2">
            <CertificateExpiry expiresAt={status.certExpiresAt} now={now} />
          </dd>
        </dl>
      )}
    </Panel>
  );
}

/** Ninety days of availability, failure reasons and the hours that fail. */
export function DetailPatterns({ screen }: { screen: ServiceDetailView }) {
  return (
    <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,21rem),1fr))] items-start gap-5">
      <HeatPanel screen={screen} />
      <ReasonsPanel screen={screen} />
    </div>
  );
}
