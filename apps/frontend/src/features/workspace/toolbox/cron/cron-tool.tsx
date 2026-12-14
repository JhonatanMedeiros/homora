import type { Service } from '@homora/shared';
import { Button } from '@homora/ui/button';
import { t } from '@/i18n';
import { ToolCopyButton } from '../tool-actions';
import { ToolColumns, ToolOutput, ToolTextField } from '../tool-fields';
import { ToolScreen } from '../tool-screen';
import { useToolDraft } from '../use-tool-draft';
import {
  explainCron,
  knownTimeZones,
  type CronError,
  type CronFieldName,
  type CronOccurrence,
} from './cron';

const EXAMPLE = { expression: '0 9 15 * 1', zone: 'UTC', after: '2026-12-01T00:00:00Z' };
const ZONES = knownTimeZones();

const fieldLabel = (field: CronFieldName) => {
  if (field === 'minute') return t('tools.cron.field.minute');
  if (field === 'hour') return t('tools.cron.field.hour');
  if (field === 'day') return t('tools.cron.field.day');
  if (field === 'month') return t('tools.cron.field.month');
  return t('tools.cron.field.weekday');
};

function failure(error: CronError, field?: CronFieldName): string {
  if (error === 'empty') return t('tools.cron.error.empty');
  if (error === 'too-long') return t('tools.cron.error.tooLong');
  if (error === 'macro') return t('tools.cron.error.macro');
  if (error === 'seconds') return t('tools.cron.error.seconds');
  if (error === 'name') return t('tools.cron.error.name');
  if (error === 'field')
    return t('tools.cron.error.field', { field: fieldLabel(field ?? 'minute') });
  if (error === 'zone') return t('tools.cron.error.zone');
  if (error === 'horizon') return t('tools.cron.error.horizon');
  if (error === 'instant') return t('tools.cron.error.clock');
  return t('tools.cron.error.fields');
}

function resultText(occurrences: readonly CronOccurrence[]): string {
  return occurrences
    .map((item, index) => `${index + 1}. ${item.local} ${item.offset} ${item.utc}`)
    .join('\n');
}

/** Local preview of a heartbeat-style cron expression. It never stores or runs a job. */
export default function CronTool({ services }: { services: readonly Service[] }) {
  void services;
  const draft = useToolDraft('cron', EXAMPLE);
  const expression = draft.fields.expression ?? '';
  const zone = draft.fields.zone ?? '';
  const after = draft.fields.after ?? '';
  const explained = explainCron(expression, zone, after);
  const expressionError =
    explained.ok || explained.error === 'zone' || explained.error === 'instant'
      ? undefined
      : failure(explained.error, explained.field);
  return (
    <ToolScreen
      title={t('tools.cron.title')}
      description={t('tools.cron.description')}
      example={<p>{t('tools.cron.example')}</p>}
      onClear={() => draft.clear()}
      actions={
        explained.ok ? (
          <ToolCopyButton text={resultText(explained.occurrences)} key={draft.revision} />
        ) : null
      }
    >
      <p className="text-sm text-muted-foreground">{t('tools.cron.grammar')}</p>
      <p className="text-sm text-muted-foreground">{t('tools.cron.unsupported')}</p>
      <p className="text-sm text-muted-foreground">{t('tools.cron.limits')}</p>
      <ToolColumns
        input={
          <div className="flex flex-col gap-4">
            <ToolTextField
              id="cron-expression"
              label={t('tools.cron.expression')}
              value={expression}
              error={expressionError}
              onChange={(value) => draft.update({ expression: value })}
            />
            <ToolTextField
              id="cron-zone"
              label={t('tools.cron.zone')}
              value={zone}
              list="cron-zones"
              error={!explained.ok && explained.error === 'zone' ? failure('zone') : undefined}
              onChange={(value) => draft.update({ zone: value })}
            />
            <datalist id="cron-zones">
              {ZONES.map((item) => (
                <option key={item} value={item} />
              ))}
            </datalist>
            <ToolTextField
              id="cron-after"
              label={t('tools.cron.after')}
              value={after}
              error={
                !explained.ok && explained.error === 'instant' ? failure('instant') : undefined
              }
              onChange={(value) => draft.update({ after: value })}
            />
            <Button
              type="button"
              variant="outline"
              onClick={() => draft.update({ after: new Date().toISOString() })}
            >
              {t('tools.cron.now')}
            </Button>
          </div>
        }
        output={
          <ToolOutput label={t('tools.output')} live>
            {explained.ok ? (
              <div className="flex flex-col gap-3">
                {explained.eitherDay ? <p>{t('tools.cron.either')}</p> : null}
                <ol className="flex flex-col gap-3">
                  {explained.occurrences.map((item, index) => (
                    <li key={item.utc} className="flex flex-col gap-1">
                      <p className="text-sm text-muted-foreground">{index + 1}</p>
                      <p className="font-mono text-sm">
                        {t('tools.cron.local')}: {item.local}
                      </p>
                      <p className="font-mono text-sm">
                        {t('tools.cron.offset')}: {item.offset}
                      </p>
                      <p className="font-mono text-sm">
                        {t('tools.cron.utc')}: {item.utc}
                      </p>
                    </li>
                  ))}
                </ol>
              </div>
            ) : (
              <p>{failure(explained.error, explained.field)}</p>
            )}
          </ToolOutput>
        }
      />
    </ToolScreen>
  );
}
