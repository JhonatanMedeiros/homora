import { Disclosure } from '@homora/ui/disclosure';
import { Container } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Field, FieldDescription, FieldLabel } from '@homora/ui/field';
import { FormSelect, FormSelectOption } from '@homora/ui/form-select';
import { Skeleton } from '@homora/ui/skeleton';
import {
  dockerHealthStates,
  dockerRunStates,
  dockerStateSource,
  type DockerContainerState,
  type DockerStateReading,
} from '../../../docker-state.js';
import { useWidgetHost, shownFields, showAllFields } from '../../../ui/host.js';
import type { WidgetUI } from '../../../ui/types.js';
import {
  defaultDockerContainersConfig,
  widgetDockerContainersWidget,
  type DockerContainersConfig,
} from '../definition.js';
import { isDockerStateReading, useDockerReading, type DockerReading } from './use-reading.js';

const notices = {
  unavailable: 'dockerContainers.unavailable',
  'never-received': 'dockerContainers.neverReceived',
  disabled: 'dockerContainers.disabled',
  missing: 'dockerContainers.missing',
} as const;

export function DockerContainersView({ config }: { config: DockerContainersConfig }) {
  const { readSource } = useWidgetHost();
  return (
    <DockerContainersContent
      reading={useDockerReading(config, readSource)}
      shows={shownFields(config)}
    />
  );
}

function ContainerList({ list }: { list: DockerStateReading['attention'] }) {
  const { t } = useWidgetHost();
  const describe = (item: DockerContainerState) =>
    [
      t(`dockerContainers.state.${item.state}`),
      item.health && t(`dockerContainers.health.${item.health}`),
    ]
      .filter(Boolean)
      .join(' · ');
  return (
    <>
      <ul className="flex flex-col divide-y">
        {list.items.map((item) => (
          <li key={item.id} className="flex min-w-0 flex-col py-1.5">
            <span className="break-all text-sm font-medium">{item.name}</span>
            <span className="text-xs text-muted-foreground">{describe(item)}</span>
          </li>
        ))}
      </ul>
      {list.total > list.items.length && (
        <p className="text-xs text-muted-foreground">
          {t('dockerContainers.showing', { shown: list.items.length, total: list.total })}
        </p>
      )}
    </>
  );
}

export function DockerContainersContent({
  reading,
  shows = showAllFields,
}: {
  reading: DockerReading;
  shows?: (field: string) => boolean;
}) {
  const { t, dates, wide } = useWidgetHost();
  if (reading.status === 'loading')
    return (
      <div role="status" aria-label={t('dockerContainers.loading')}>
        <Skeleton className="h-10 w-full motion-reduce:animate-none" />
      </div>
    );
  if (reading.status === 'error')
    return (
      <p role="alert" className="text-sm text-destructive">
        {t('dockerContainers.error')}
      </p>
    );
  const { data, outdated } = reading;
  const { status, readAt } = data.source;
  const name = data.source.name || t('dockerContainers.local');
  const notice = status === 'current' || status === 'stale' ? null : notices[status];
  if (notice)
    return (
      <div className="flex min-w-0 flex-col gap-1">
        <p className="break-all text-sm font-medium">{name}</p>
        <p role="status" className="text-sm text-muted-foreground">
          {t(notice)}
        </p>
      </div>
    );
  const time =
    readAt === null ? '' : dates.format(readAt, { dateStyle: 'medium', timeStyle: 'short' });
  const { counts, attention, inactive } = data;
  const empty = counts?.total === 0 && !data.incomplete;
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <p className="break-all text-xs text-muted-foreground">
        {name}
        {status === 'current' && !outdated && ` · ${t('dockerContainers.readAt', { time })}`}
      </p>
      {(outdated || status === 'stale') && (
        <p role="status" className="text-xs">
          {t(outdated ? 'dockerContainers.outdated' : 'dockerContainers.stale', { time })}
        </p>
      )}
      {data.truncated && <p className="text-xs">{t('dockerContainers.truncated')}</p>}
      {data.incomplete && <p className="text-xs">{t('dockerContainers.incomplete')}</p>}
      {empty ? (
        <p className="text-sm text-muted-foreground">{t('dockerContainers.empty')}</p>
      ) : (
        <>
          <div className={wide ? 'grid min-w-0 gap-3 sm:grid-cols-2' : 'flex flex-col gap-3'}>
            {shows('attention') && (
              <section className="min-w-0">
                <h4 className="text-sm font-semibold">
                  {t('dockerContainers.attention', { count: attention.total })}
                </h4>
                {attention.total > 0 ? (
                  <ContainerList list={attention} />
                ) : (
                  // Only a complete current reading can say that nothing needs attention.
                  counts &&
                  !data.incomplete &&
                  !data.truncated && (
                    <p className="text-xs text-muted-foreground">
                      {t('dockerContainers.noAttention')}
                    </p>
                  )
                )}
              </section>
            )}
            {shows('inactive') && inactive.total > 0 && (
              <Disclosure
                className="min-w-0"
                label={t('dockerContainers.inactive', { count: inactive.total })}
              >
                <ContainerList list={inactive} />
              </Disclosure>
            )}
          </div>
          {/* After the lists: a short tile must show what needs attention first. */}
          {shows('totals') && counts && (
            <>
              <p className="text-sm">{t('dockerContainers.total', { count: counts.total })}</p>
              <ul className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
                {dockerRunStates
                  .filter((key) => counts.states[key] > 0)
                  .map((key) => (
                    <li key={key}>
                      {t(`dockerContainers.state.${key}`)}: {counts.states[key]}
                    </li>
                  ))}
                {dockerHealthStates
                  .filter((key) => counts.health[key] > 0)
                  .map((key) => (
                    <li key={key}>
                      {t(`dockerContainers.health.${key}`)}: {counts.health[key]}
                    </li>
                  ))}
              </ul>
            </>
          )}
        </>
      )}
    </div>
  );
}

function Editor({
  config,
  onChange,
}: {
  config: DockerContainersConfig;
  onChange: (config: DockerContainersConfig) => void;
}) {
  const { t, readSource } = useWidgetHost();
  const [sources, setSources] = useState<string[]>([]);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    const load = async () => {
      try {
        const data = await readSource?.<unknown>(
          dockerStateSource.contract,
          { source: '', limit: 1 },
          controller.signal,
        );
        if (!isDockerStateReading(data)) throw new Error('invalid');
        if (!controller.signal.aborted) setSources(data.sources);
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      }
    };
    void load();
    return () => controller.abort();
  }, [readSource]);
  // The saved selection stays visible even when that source is gone.
  const options = Array.from(new Set(['', ...sources, config.source]));
  return (
    <div className="flex flex-col gap-4">
      <Field>
        <FieldLabel htmlFor="docker-containers-source">{t('dockerContainers.source')}</FieldLabel>
        <FormSelect
          id="docker-containers-source"
          value={config.source}
          onChange={(event) => onChange({ ...config, source: event.target.value })}
        >
          {options.map((source) => (
            <FormSelectOption key={source} value={source}>
              {source || t('dockerContainers.local')}
            </FormSelectOption>
          ))}
        </FormSelect>
        <FieldDescription>{t('dockerContainers.sourceHint')}</FieldDescription>
      </Field>
      {failed && (
        <p role="alert" className="text-sm text-destructive">
          {t('dockerContainers.sourceError')}
        </p>
      )}
      <Field>
        <FieldLabel htmlFor="docker-containers-limit">{t('dockerContainers.limit')}</FieldLabel>
        <FormSelect
          id="docker-containers-limit"
          value={String(config.limit)}
          onChange={(event) => onChange({ ...config, limit: Number(event.target.value) })}
        >
          {[...new Set([5, 10, 20, 50, config.limit])]
            .sort((a, b) => a - b)
            .map((limit) => (
              <FormSelectOption key={limit} value={String(limit)}>
                {limit}
              </FormSelectOption>
            ))}
        </FormSelect>
      </Field>
    </div>
  );
}

export const widgetUI: WidgetUI = {
  name: 'pageWidgets.widgetDockerContainers',
  description: 'pageWidgets.widgetDockerContainersDesc',
  category: 'monitoring',
  keywords: ['docker', 'container', 'healthcheck'],
  defaultConfig: defaultDockerContainersConfig,
  parse: widgetDockerContainersWidget.parseConfig,
  View: ({ config }) => <DockerContainersView config={config as DockerContainersConfig} />,
  Editor: ({ config, onChange }) => (
    <Editor config={config as DockerContainersConfig} onChange={onChange} />
  ),
  Gallery: () => <Container aria-hidden="true" />,
  canSubmit: (config) => !!widgetDockerContainersWidget.parseConfig(config),
};
