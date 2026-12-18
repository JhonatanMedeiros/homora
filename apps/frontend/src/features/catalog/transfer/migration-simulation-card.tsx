import { LoaderCircle } from 'lucide-react';
import { useState, type ChangeEvent } from 'react';
import { configTransfer, type MigrationSimulation } from '@homora/contracts';
import { Button } from '@homora/ui/button';
import { Card, CardContent, CardDescription, CardHeader } from '@homora/ui/card';
import { Input } from '@homora/ui/input';
import { SectionTitle } from '@/components/section-title';
import { t } from '@/i18n';
import { api } from '@/lib/api-client';
import { MAX_FILE_BYTES } from './transfer-model';

const KINDS = ['groups', 'services', 'pages', 'widgets', 'heartbeats'] as const;
const OUTCOMES = ['preserved', 'omitted', 'pending'] as const;

/** Pairs each item with a key; names can repeat, so a repeat gets its count appended. */
function uniqueKeys<T>(items: readonly T[], base: (item: T) => string): [T, string][] {
  const seen = new Map<string, number>();
  return items.map((item) => {
    const name = base(item);
    const count = seen.get(name) ?? 0;
    seen.set(name, count + 1);
    return [item, count === 0 ? name : `${name}#${count}`];
  });
}

function Result({ result }: { result: MigrationSimulation }) {
  const { counts, totals, request } = result;
  return (
    <div className="flex flex-col gap-3" role="status">
      {request.blocked ? (
        <p className="text-sm">{t('simulation.blocked', { bytes: request.bytes })}</p>
      ) : (
        <>
          <p className="text-sm">
            {t('simulation.totals', {
              preserved: totals.preserved,
              omitted: totals.omitted,
              pending: totals.pending,
            })}
          </p>
          <ul className="flex flex-col gap-1 text-sm">
            {KINDS.map((kind) => (
              <li key={kind}>
                {t('simulation.count', {
                  kind: t(`simulation.kind.${kind}`),
                  source: counts.source[kind],
                  before: counts.destinationBefore[kind],
                  after: counts.destinationAfter[kind],
                })}
              </li>
            ))}
          </ul>
          {result.collisions.length > 0 && (
            <>
              <p className="text-sm font-medium">{t('simulation.collisions')}</p>
              <ul className="flex flex-col gap-1 text-sm">
                {uniqueKeys(
                  result.collisions,
                  (item) => `${item.kind}:${item.group}:${item.name}`,
                ).map(([item, key]) => (
                  <li key={key} className="break-words">
                    {item.name}
                  </li>
                ))}
              </ul>
            </>
          )}
          {result.pages.length > 0 && (
            <ul className="flex flex-col gap-1 text-sm">
              {uniqueKeys(result.pages, (page) => page.name).map(([page, key]) => (
                <li key={key} className="break-words">
                  {t('simulation.page', {
                    name: page.name,
                    status: t(`simulation.pageStatus.${page.status}`),
                  })}
                </li>
              ))}
            </ul>
          )}
          {result.unlinked.length > 0 && (
            <>
              <p className="text-sm font-medium">{t('simulation.unlinked')}</p>
              <ul className="flex flex-col gap-1 text-sm">
                {uniqueKeys(result.unlinked, (item) => `${item.page}:${item.name}`).map(
                  ([item, key]) => (
                    <li key={key} className="break-words">
                      {item.name} ({item.page})
                    </li>
                  ),
                )}
              </ul>
            </>
          )}
          {OUTCOMES.map((outcome) => {
            const items = result.items.filter((item) => item.outcome === outcome);
            return items.length === 0 ? null : (
              <details key={outcome} className="text-sm">
                <summary className="cursor-pointer">
                  {t(`simulation.outcome.${outcome}`, { count: items.length })}
                </summary>
                <ul className="mt-1 flex flex-col gap-1">
                  {uniqueKeys(items, (item) => `${item.kind}:${item.name}`).map(([item, key]) => (
                    <li key={key} className="break-words">
                      {item.name} — {t(`simulation.reason.${item.reason}`)}
                    </li>
                  ))}
                </ul>
              </details>
            );
          })}
          {result.itemsTruncated && (
            <p className="text-xs text-muted-foreground">{t('simulation.truncated')}</p>
          )}
        </>
      )}
      <p className="text-sm font-medium">{t('simulation.notCarried')}</p>
      <ul className="flex flex-col gap-1 text-sm">
        {result.notCarried.map((item) => (
          <li key={item}>{t(`simulation.carried.${item}`)}</li>
        ))}
      </ul>
      <p className="text-xs text-muted-foreground">
        {t('simulation.request', { bytes: request.bytes, max: request.maxBytes })}
      </p>
    </div>
  );
}

/** Plans this installation's export into an empty or uploaded destination, offline, writing nothing. */
export function MigrationSimulationCard() {
  const [result, setResult] = useState<MigrationSimulation | null>(null);
  const [state, setState] = useState<'idle' | 'loading' | 'error'>('idle');
  const [message, setMessage] = useState<string | null>(null);
  async function run(destination: 'empty' | 'file', file?: File) {
    setState('loading');
    setMessage(null);
    setResult(null);
    let content: string | undefined;
    try {
      content = file ? await file.text() : undefined;
    } catch {
      setMessage(t('transfer.readFailed'));
      setState('error');
      return;
    }
    try {
      setResult(
        await api.request(configTransfer.simulate, {
          body: { destination, ...(content === undefined ? {} : { content }) },
        }),
      );
      setState('idle');
    } catch {
      setMessage(t('simulation.error'));
      setState('error');
    }
  }
  async function choose(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (file.size > MAX_FILE_BYTES) {
      setResult(null);
      setMessage(t('simulation.tooLarge'));
      setState('error');
      return;
    }
    await run('file', file);
  }
  return (
    <section aria-labelledby="simulation-title">
      <Card>
        <CardHeader>
          <SectionTitle id="simulation-title">{t('simulation.title')}</SectionTitle>
          <CardDescription>{t('simulation.hint')}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <Button
            type="button"
            variant="outline"
            className="w-fit"
            disabled={state === 'loading'}
            onClick={() => void run('empty')}
          >
            {state === 'loading' && (
              <LoaderCircle className="animate-spin" data-icon="inline-start" />
            )}
            {t('simulation.empty')}
          </Button>
          <Input
            type="file"
            accept=".json,.yaml,.yml"
            aria-label={t('simulation.file')}
            disabled={state === 'loading'}
            onChange={(event) => void choose(event)}
          />
          {state === 'error' && message && <p role="alert">{message}</p>}
          {result && <Result result={result} />}
        </CardContent>
      </Card>
    </section>
  );
}
