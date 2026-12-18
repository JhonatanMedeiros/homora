import { useState } from 'react';
import { CircleAlert, CircleCheck, CircleX, LoaderCircle } from 'lucide-react';
import { restore, type RehearsalResult } from '@homora/contracts';
import { Button } from '@homora/ui/button';
import { Card, CardContent, CardDescription, CardHeader } from '@homora/ui/card';
import { SectionTitle } from '@/components/section-title';
import { formatDateTime, formatNumber, t } from '@/i18n';
import { api, apiErrorText } from '@/lib/api-client';
import { useApiQuery } from '@/lib/server-state';

const ICON = { ok: CircleCheck, warning: CircleAlert, missing: CircleX, incompatible: CircleX };

function Result({ result }: { result: RehearsalResult }) {
  return (
    <div className="flex flex-col gap-3">
      <p className="font-medium" role="status">
        {t(`rehearsal.verdict.${result.verdict}`)}
      </p>
      <p className="text-sm text-muted-foreground">
        {result.backupCreatedAt
          ? t('rehearsal.created', { date: formatDateTime(Date.parse(result.backupCreatedAt)) })
          : t('rehearsal.createdUnknown')}
      </p>
      <ul aria-label={t('rehearsal.components')} className="flex flex-col gap-2">
        {result.components.map((item) => {
          const Icon = ICON[item.status];
          return (
            <li key={item.id} className="flex items-start gap-2 text-sm">
              <Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
              <span className="min-w-0 break-words">
                <span className="font-medium">{t(`rehearsal.component.${item.id}`)}</span>
                {' · '}
                {t(`rehearsal.status.${item.status}`)}
                {' · '}
                {t(`rehearsal.code.${item.code}`, {
                  total: formatNumber(item.counts?.total ?? 0),
                  missing: formatNumber(item.counts?.missing ?? 0),
                })}
              </span>
            </li>
          );
        })}
      </ul>
      {result.pending.length > 0 && (
        <ul aria-label={t('rehearsal.pending')} className="flex flex-col gap-1 text-sm">
          {result.pending.map((item) => (
            <li key={item.kind}>
              {t('rehearsal.pendingKind', {
                kind: item.kind,
                count: formatNumber(item.count),
                oldest: item.oldestAt ? formatDateTime(item.oldestAt) : '-',
              })}
            </li>
          ))}
        </ul>
      )}
      <p className="text-xs text-muted-foreground">{t('rehearsal.untouched')}</p>
    </div>
  );
}

/** Checks a backup kept beside the database, in a private copy, before it replaces anything. */
export function RestoreRehearsalCard() {
  const backups = useApiQuery(restore.backups);
  const [running, setRunning] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [result, setResult] = useState<RehearsalResult | null>(null);
  async function rehearse(name: string) {
    setRunning(name);
    setFailure(null);
    setResult(null);
    try {
      setResult(await api.request(restore.rehearse, { body: { name } }));
    } catch (error) {
      setFailure(apiErrorText(error, t('rehearsal.error')));
    } finally {
      setRunning(null);
    }
  }
  const list = backups.data?.backups ?? [];
  return (
    <section aria-labelledby="rehearsal-title">
      <Card>
        <CardHeader>
          <SectionTitle id="rehearsal-title">{t('rehearsal.title')}</SectionTitle>
          <CardDescription>{t('rehearsal.hint')}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {backups.isError ? (
            <p role="alert">{t('rehearsal.listError')}</p>
          ) : list.length === 0 && backups.data ? (
            <p className="text-sm">{t('rehearsal.none')}</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {list.map((item) => (
                <li key={item.name} className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    className="h-auto min-h-9 max-w-full whitespace-normal break-all pointer-coarse:min-h-11"
                    disabled={running !== null}
                    onClick={() => void rehearse(item.name)}
                  >
                    {running === item.name && <LoaderCircle className="animate-spin" />}
                    {t('rehearsal.check', { name: item.name })}
                  </Button>
                  <span className="text-xs text-muted-foreground">
                    {t('rehearsal.file', {
                      size: formatNumber(Math.max(1, Math.round(item.bytes / 1024))),
                      date: formatDateTime(item.modifiedAt),
                    })}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {failure && <p role="alert">{failure}</p>}
          {result && <Result result={result} />}
        </CardContent>
      </Card>
    </section>
  );
}
