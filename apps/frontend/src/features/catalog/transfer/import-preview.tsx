import { isSummaryWidgetType } from '@homora/widgets/summary';
import { getWidgetUI } from '@/lib/widget-ui';
import { CircleAlert, TriangleAlert } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@homora/ui/alert';
import { Badge } from '@homora/ui/badge';
import { t, tOr, type MessageKey } from '@/i18n';
import type { Plan } from './transfer-model';

function withDistinctKeys<T>(items: readonly T[], label: (item: T) => string) {
  const seen = new Map<string, number>();
  return items.map((item) => {
    const base = label(item);
    const count = (seen.get(base) ?? 0) + 1;
    seen.set(base, count);
    return { item, key: count === 1 ? base : `${base}#${count}` };
  });
}

/** Import report: what is added, what already exists, and what was skipped. */
export function ImportPreview({ plan }: { plan: Plan }) {
  const { summary } = plan;
  const heartbeatKeys = new Map<string, number>();
  const unreadable = plan.issues.filter(
    (issue) => issue.code === 'invalid-syntax' || issue.code === 'invalid-document',
  );
  if (unreadable.length > 0)
    return (
      <Alert variant="destructive">
        <CircleAlert aria-hidden="true" />
        <AlertTitle>{t('transfer.unreadable')}</AlertTitle>
        <AlertDescription>
          {unreadable.map((issue) => (
            <span key={issue.code}>{t(`transfer.issue.${issue.code}` as MessageKey)}</span>
          ))}
        </AlertDescription>
      </Alert>
    );
  // A Summary widget the page already has is nothing to review.
  const widgets = plan.widgets.filter(
    (widget) => widget.status === 'new' || !isSummaryWidgetType(widget.type),
  );
  return (
    <div className="flex flex-col gap-4" aria-label={t('transfer.previewTitle')} role="group">
      <p className="text-sm font-medium">
        {t('transfer.summary', {
          groups: t('transfer.groupsCount', { count: summary.newGroups }),
          services: t('transfer.servicesCount', { count: summary.newServices }),
          duplicates: t('transfer.duplicatesCount', { count: summary.duplicates }),
        })}
      </p>
      {(plan.heartbeats?.length ?? 0) > 0 && (
        <section className="flex flex-col gap-2">
          <h3 className="font-medium">{t('transfer.heartbeatsTitle')}</h3>
          <p className="text-sm text-muted-foreground">{t('transfer.heartbeatsHint')}</p>
          <ul className="flex flex-col gap-1 rounded-md border p-2 text-sm">
            {plan.heartbeats?.map((heartbeat) => {
              const count = heartbeatKeys.get(heartbeat.name) ?? 0;
              heartbeatKeys.set(heartbeat.name, count + 1);
              return (
                <li key={`${heartbeat.name}:${count}`} className="flex justify-between gap-2">
                  <span>{heartbeat.name}</span>
                  <Badge variant={heartbeat.status === 'new' ? 'success' : 'secondary'}>
                    {heartbeat.status === 'new'
                      ? t('transfer.statusNew')
                      : t('transfer.statusDuplicate')}
                  </Badge>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      {plan.services.length > 0 && (
        <ul className="flex max-h-72 flex-col gap-1 overflow-y-auto rounded-md border p-2 text-sm">
          {withDistinctKeys(plan.services, (service) =>
            [service.group, service.name, service.url, service.alias ?? '', service.status].join(
              '\n',
            ),
          ).map(({ item: service, key }) => (
            <li key={key} className="flex flex-wrap items-center justify-between gap-2 px-1 py-0.5">
              <span className="min-w-0 break-words">
                <b className="font-semibold">{service.name}</b>{' '}
                <span className="text-muted-foreground">· {service.group}</span>
              </span>
              <Badge variant={service.status === 'new' ? 'success' : 'secondary'}>
                {service.status === 'new' ? t('transfer.statusNew') : t('transfer.statusDuplicate')}
              </Badge>
            </li>
          ))}
        </ul>
      )}
      {widgets.length > 0 && (
        <ul className="flex flex-col gap-1 rounded-md border p-2 text-sm">
          {withDistinctKeys(widgets, (widget) =>
            [widget.page, widget.name, widget.type, widget.status].join('\n'),
          ).map(({ item: widget, key }) => (
            <li key={key} className="flex justify-between gap-2">
              <span>
                {widget.name || tOr(getWidgetUI(widget.type)?.name ?? '', widget.type)} ·{' '}
                {widget.page}
              </span>
              <Badge variant={widget.status === 'new' ? 'success' : 'secondary'}>
                {widget.status === 'new' ? t('transfer.statusNew') : t('pageWidgets.skipped')}
              </Badge>
            </li>
          ))}
        </ul>
      )}
      {plan.issues.length > 0 && (
        <section aria-label={t('transfer.issues')} className="flex flex-col gap-2">
          <h3 className="font-label text-base">{t('transfer.issues')}</h3>
          <ul className="flex flex-col gap-1 text-sm">
            {withDistinctKeys(plan.issues, (issue) =>
              [issue.path, issue.code, issue.severity].join('\n'),
            ).map(({ item: issue, key }) => {
              const Icon = issue.severity === 'error' ? CircleAlert : TriangleAlert;
              return (
                <li key={key} className="flex items-start gap-2">
                  <Icon
                    aria-hidden="true"
                    className={
                      issue.severity === 'error'
                        ? 'mt-0.5 size-4 shrink-0 text-destructive'
                        : 'mt-0.5 size-4 shrink-0 text-muted-foreground'
                    }
                  />
                  <span>
                    {t(`transfer.issue.${issue.code}` as MessageKey)}
                    {issue.path && (
                      <small className="block font-mono text-xs text-muted-foreground">
                        {t('transfer.issuePath', { path: issue.path })}
                      </small>
                    )}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
