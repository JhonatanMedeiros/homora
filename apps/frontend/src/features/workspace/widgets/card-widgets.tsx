import { shownFields } from '@homora/widgets';
import { createPresentationCatalog } from '@homora/integrations/frontend/catalog';
import { formatNumber, formatTime, t } from '@/i18n';
import { formatBytes } from '@/lib/data-units';
import type { CardWidgetState } from './use-card-widgets';
import { WidgetErrorBoundary } from './widget-error-boundary';
import { WidgetSkeleton } from '@/components/skeletons';

const presentations = createPresentationCatalog((key) => key, {
  number: formatNumber,
  bytes: formatBytes,
});

/** Integration data within the card, with loading, error, and invalid data states. */
export function CardWidgets({
  widgets,
  layout = 'card',
}: {
  widgets: CardWidgetState[];
  layout?: 'card' | 'list' | 'page';
}) {
  if (widgets.length === 0) return null;
  return (
    <div className="flex flex-col gap-2">
      {widgets.map((entry) => (
        <WidgetErrorBoundary key={entry.widget.id}>
          <section
            aria-label={t('cardWidget.region', { name: entry.widget.name })}
            className={
              layout === 'card'
                ? 'w-full max-w-2xl rounded-md bg-muted/60 px-3 py-2'
                : 'w-full max-w-full'
            }
          >
            {entry.status === 'ready' ? (
              <>
                <dl
                  className={
                    layout === 'page'
                      ? 'grid grid-cols-[repeat(auto-fit,minmax(min(6rem,100%),1fr))] gap-3'
                      : 'flex flex-wrap items-baseline gap-x-4 gap-y-1'
                  }
                >
                  {entry.stats
                    .filter((stat) => shownFields(entry.widget)(stat.field))
                    .map((stat) => (
                      <div
                        key={stat.label}
                        className={
                          layout === 'page'
                            ? 'flex min-w-0 flex-col gap-1'
                            : 'flex min-w-0 items-baseline gap-1.5'
                        }
                      >
                        <dt className="shrink-0 text-xs text-muted-foreground">{stat.label}</dt>
                        <dd
                          className={
                            layout === 'page'
                              ? 'font-mono text-lg font-semibold tabular-nums wrap-anywhere'
                              : 'min-w-0 truncate font-mono text-sm font-medium tabular-nums'
                          }
                        >
                          {layout === 'page' ? (
                            <span key={stat.value} className="motion-feedback">
                              {stat.value}
                            </span>
                          ) : (
                            stat.value
                          )}
                          {layout === 'page' && stat.id && (
                            <UsageBar metric={stat.id} value={stat.value} />
                          )}
                        </dd>
                      </div>
                    ))}
                </dl>
                {entry.stale && (
                  <p role="status" className="mt-1.5 text-xs text-warning">
                    {entry.checkedAt
                      ? t('cardWidget.staleSince', {
                          time: formatTime(Date.parse(entry.checkedAt)),
                        })
                      : t('cardWidget.stale')}
                  </p>
                )}
              </>
            ) : entry.status === 'unconfigured' ? (
              <p className="text-xs text-muted-foreground">{t('cardWidget.unconfigured')}</p>
            ) : entry.status === 'loading' ? (
              <WidgetSkeleton
                label={t('cardWidget.loading')}
                count={presentations.placeholderCount(entry.widget.type)}
              />
            ) : (
              <p className="text-xs text-muted-foreground">
                {entry.status === 'invalid' ? t('cardWidget.invalid') : t('cardWidget.error')}
              </p>
            )}
          </section>
        </WidgetErrorBoundary>
      ))}
    </div>
  );
}

const barColor = { cpu: 'bg-info', memory: 'bg-link-violet', disk: 'bg-link-teal' };
function UsageBar({ metric, value }: { metric: keyof typeof barColor; value: string }) {
  if (!/^\d+(?:\.\d+)?%$/.test(value) || Number.parseFloat(value) > 100) return null;
  return (
    <span aria-hidden="true" className="mt-1 block h-1.5 overflow-hidden rounded-full bg-muted">
      <span
        className={`motion-bar-fill block h-full rounded-full ${barColor[metric]}`}
        style={{ width: value }}
      />
    </span>
  );
}
