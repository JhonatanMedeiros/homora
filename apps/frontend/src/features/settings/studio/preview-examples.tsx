import type { ReactNode } from 'react';
import { TriangleAlert } from 'lucide-react';
import { Button } from '@homora/ui/button';
import { Progress } from '@homora/ui/progress';
import { StatusLight } from '@/components/status-light';
import type { LightState } from '@/lib/services';
import { t } from '@/i18n';

const CARDS: { number: number; state: LightState }[] = (
  ['available', 'available', 'degraded', 'unavailable', 'maintenance', 'unknown'] as const
).map((state, index) => ({ number: index + 1, state }));

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h4 className="text-sm font-medium text-muted-foreground">{title}</h4>
      {children}
    </section>
  );
}

/** Made-up content that covers what a dashboard can show, so a theme is judged on all of it. */
export function PreviewExamples() {
  return (
    <div className="flex flex-col gap-4">
      <Block title={t('studio.example.grid')}>
        <ul data-homora="service-grid" className="grid grid-cols-2 gap-2 xl:grid-cols-3">
          {CARDS.map(({ number, state }) => (
            <li
              key={number}
              data-homora="service-card"
              className="service-surface flex min-w-0 flex-col gap-2 border bg-card p-3 text-card-foreground"
            >
              <span className="truncate text-sm font-medium">
                {t('studio.example.service', { number })}
              </span>
              <span className="truncate text-xs text-muted-foreground">
                {t('studio.example.host', { number })}
              </span>
              <StatusLight state={state} />
            </li>
          ))}
        </ul>
      </Block>
      <Block title={t('studio.example.widgets')}>
        <div data-slot="card" className="flex flex-col gap-2 rounded-lg border bg-card p-3">
          <span className="text-sm font-medium">{t('studio.example.widgetTitle')}</span>
          <Progress value={78} aria-label={t('studio.example.widgetTitle')} />
          <span className="font-mono text-xs text-muted-foreground">
            {t('studio.example.widgetValue')}
          </span>
        </div>
      </Block>
      <Block title={t('studio.example.incident')}>
        <div
          data-slot="card"
          className="flex flex-wrap items-center gap-3 rounded-lg border bg-card p-3"
        >
          <TriangleAlert aria-hidden="true" className="size-4 text-destructive" />
          <span className="min-w-0 flex-1 text-sm">{t('studio.example.incidentText')}</span>
          <Button type="button" size="sm">
            {t('studio.example.incidentAction')}
          </Button>
        </div>
      </Block>
      <Block title={t('studio.example.empty')}>
        <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed p-4 text-center">
          <p className="text-sm text-muted-foreground">{t('studio.example.emptyText')}</p>
          <p className="text-sm text-accent-text">{t('studio.example.emptyAction')}</p>
          <Button type="button" size="sm" variant="outline">
            {t('studio.example.emptyAction')}
          </Button>
        </div>
      </Block>
    </div>
  );
}
