import { dependencies as dependencyRoutes } from '@homora/contracts';
import { api } from '@/lib/api-client';
import { useEffect, useState, useRef } from 'react';
import { potentialDependents, type Dependency } from '@homora/shared';
import { Button } from '@homora/ui/button';
import { useNow } from '@/hooks/use-now';
import { formatDateTime, t } from '@/i18n';

type Named = { id: number; name: string };

/** Read the saved graph on demand, independently of the map's cached data. */
export function ImpactConsultation({
  roots,
  services,
  onSelect,
}: {
  roots: Named[];
  services: Named[];
  onSelect: (id: number) => void;
}) {
  const [attempt, setAttempt] = useState(0);
  const [value, setValue] = useState<{ edges: Dependency[]; at: number } | null>(null);
  const [state, setState] = useState<'idle' | 'loading' | 'error' | 'ready'>('idle');
  const now = useNow();
  const key = roots
    .map((root) => root.id)
    .sort((a, b) => a - b)
    .join(',');
  const [seenQuery, setSeenQuery] = useState({ attempt, key });
  if (seenQuery.attempt !== attempt || seenQuery.key !== key) {
    setSeenQuery({ attempt, key });
    if (attempt) {
      setState('loading');
      setValue(null);
    }
  }
  const requestedKey = useRef(key);
  useEffect(() => {
    const generation = key;
    requestedKey.current = generation;
    if (!attempt) return;
    const controller = new AbortController();
    const isCurrent = () =>
      !controller.signal.aborted && Object.is(requestedKey.current, generation);
    void api
      .request(dependencyRoutes.list, { signal: controller.signal })
      .then((data) => {
        // The impact is computed from these ids: a malformed edge would invent a dependency.
        const valid = data.every(
          (item) =>
            Number.isSafeInteger(item.serviceId) &&
            item.serviceId > 0 &&
            Number.isSafeInteger(item.dependsOnId) &&
            item.dependsOnId > 0,
        );
        if (!valid) throw new Error('invalid');
        return data;
      })
      .then((edges) => {
        if (isCurrent()) {
          setValue({ edges, at: Date.now() });
          setState('ready');
        }
        return null;
      })
      .catch(() => {
        if (isCurrent()) setState('error');
      });
    return () => controller.abort();
  }, [attempt, key]);
  const result = value
    ? potentialDependents(
        roots.map((root) => root.id),
        value.edges,
        new Date(value.at).toISOString(),
      )
    : null;
  const names = new Map(services.map((service) => [service.id, service.name]));
  return (
    <section className="flex flex-col gap-2" aria-label={t('impactQuery.title')}>
      <h4 className="text-sm font-semibold">{t('impactQuery.title')}</h4>
      <p className="text-xs text-muted-foreground">{t('impactQuery.description')}</p>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="w-fit"
        disabled={state === 'loading'}
        onClick={() => setAttempt((n) => n + 1)}
      >
        {t(state === 'idle' ? 'impactQuery.show' : 'impactQuery.refresh')}
      </Button>
      {state === 'loading' && <p role="status">{t('common.loading')}</p>}
      {state === 'error' && <p role="alert">{t('impactQuery.error')}</p>}
      {value && result && (
        <>
          <p className="text-xs text-muted-foreground">
            {t('impactQuery.evaluated', { time: formatDateTime(value.at) })}
          </p>
          {now - value.at > 120_000 && <p role="status">{t('impactQuery.stale')}</p>}
          {result.paths.length === 0 ? (
            <p className="text-sm">{t('impactQuery.empty')}</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {result.paths.map((path) => (
                <li key={path.join(':')} className="text-sm">
                  <span className="font-medium">
                    {t(path.length === 2 ? 'impactQuery.direct' : 'impactQuery.transitive')}
                  </span>
                  {' · '}
                  {path.map((id, index) => (
                    <span key={id}>
                      {index > 0 && ' → '}
                      {names.has(id) ? (
                        <Button
                          type="button"
                          variant="link"
                          className="h-auto p-0"
                          onClick={() => onSelect(id)}
                        >
                          {names.get(id)}
                        </Button>
                      ) : (
                        t('impactQuery.unknownMonitor', { id })
                      )}
                    </span>
                  ))}
                </li>
              ))}
            </ul>
          )}
          {result.truncated && <p>{t('impactQuery.truncated')}</p>}
          <p className="text-xs text-muted-foreground">{t('impactQuery.limits')}</p>
        </>
      )}
    </section>
  );
}
