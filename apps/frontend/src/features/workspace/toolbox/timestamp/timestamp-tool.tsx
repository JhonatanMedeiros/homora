import type { Service } from '@homora/shared';
import { Button } from '@homora/ui/button';
import { Field, FieldLabel } from '@homora/ui/field';
import { FormSelect, FormSelectOption } from '@/components/form-select';
import { t } from '@/i18n';
import { knownTimeZones } from '../time-zones';
import { ToolCopyButton } from '../tool-actions';
import { ToolColumns, ToolOutput, ToolTextField } from '../tool-fields';
import { ToolScreen } from '../tool-screen';
import { useToolDraft } from '../use-tool-draft';
import {
  fromUnix,
  parseWall,
  toUnix,
  type InstantView,
  type TimeUnit,
  type TimestampError,
  type TimestampExplanation,
} from './timestamp';

const EXAMPLE = {
  mode: 'wall',
  unit: 'milliseconds',
  unix: '0',
  zone: 'America/Sao_Paulo',
  wall: '2024-06-15T15:00:00',
  choice: '',
};
const ZONES = knownTimeZones();
const BROWSER_ZONE = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';

function failure(error: TimestampError): string {
  if (error === 'empty') return t('tools.timestamp.error.empty');
  if (error === 'range') return t('tools.timestamp.error.range');
  if (error === 'zone') return t('tools.timestamp.error.zone');
  if (error === 'gap') return t('tools.timestamp.error.gap');
  return t('tools.timestamp.error.invalid');
}

function resultText(view: InstantView): string {
  return [
    `${t('tools.timestamp.utc')}: ${view.utc}`,
    `${t('tools.timestamp.seconds')}: ${view.seconds}`,
    `${t('tools.timestamp.milliseconds')}: ${view.milliseconds}`,
    `${t('tools.timestamp.zoned')} (${view.zone.zone}): ${view.zone.local} ${view.zone.offset}`,
    `${t('tools.timestamp.browser')} (${view.browser.zone}): ${view.browser.local} ${view.browser.offset}`,
  ].join('\n');
}

function explain(fields: Record<string, string>): TimestampExplanation {
  const zone = fields.zone ?? '';
  const unit: TimeUnit = fields.unit === 'seconds' ? 'seconds' : 'milliseconds';
  if (fields.mode === 'unix') return fromUnix(fields.unix ?? '', unit, zone, BROWSER_ZONE);
  const parts = parseWall(fields.wall ?? '');
  if (!parts) return { ok: false, error: 'invalid' };
  return toUnix(parts, zone, BROWSER_ZONE, fields.choice ?? '');
}

/** Local Unix and zoned-date conversion. A repeated local hour waits for an explicit offset. */
export default function TimestampTool({ services }: { services: readonly Service[] }) {
  void services;
  const draft = useToolDraft('timestamp', EXAMPLE);
  const explained = explain(draft.fields);
  const mode = draft.fields.mode === 'unix' ? 'unix' : 'wall';
  const unit = draft.fields.unit === 'seconds' ? 'seconds' : 'milliseconds';
  return (
    <ToolScreen
      title={t('tools.timestamp.title')}
      description={t('tools.timestamp.description')}
      example={<p>{t('tools.timestamp.example')}</p>}
      onClear={() => draft.clear()}
      actions={
        explained.ok ? (
          <ToolCopyButton text={resultText(explained.view)} key={draft.revision} />
        ) : null
      }
    >
      <p className="text-sm text-muted-foreground">{t('tools.timestamp.limits')}</p>
      <ToolColumns
        input={
          <div className="flex flex-col gap-4">
            <Field>
              <FieldLabel htmlFor="timestamp-mode">{t('tools.timestamp.mode')}</FieldLabel>
              <FormSelect
                id="timestamp-mode"
                value={mode}
                aria-label={t('tools.timestamp.mode')}
                onChange={(event) => draft.update({ mode: event.target.value, choice: '' })}
              >
                <FormSelectOption value="unix">{t('tools.timestamp.mode.unix')}</FormSelectOption>
                <FormSelectOption value="wall">{t('tools.timestamp.mode.wall')}</FormSelectOption>
              </FormSelect>
            </Field>
            {mode === 'unix' ? (
              <>
                <Field>
                  <FieldLabel htmlFor="timestamp-unit">{t('tools.timestamp.unit')}</FieldLabel>
                  <FormSelect
                    id="timestamp-unit"
                    value={unit}
                    aria-label={t('tools.timestamp.unit')}
                    onChange={(event) => draft.update({ unit: event.target.value })}
                  >
                    <FormSelectOption value="seconds">
                      {t('tools.timestamp.unit.seconds')}
                    </FormSelectOption>
                    <FormSelectOption value="milliseconds">
                      {t('tools.timestamp.unit.milliseconds')}
                    </FormSelectOption>
                  </FormSelect>
                </Field>
                <ToolTextField
                  id="timestamp-unix"
                  label={t('tools.timestamp.unix')}
                  value={draft.fields.unix ?? ''}
                  error={explained.ok ? undefined : failure(explained.error)}
                  onChange={(value) => draft.update({ unix: value })}
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={() =>
                    draft.update({
                      mode: 'unix',
                      unit: 'milliseconds',
                      unix: String(Date.now()),
                      choice: '',
                    })
                  }
                >
                  {t('tools.timestamp.now')}
                </Button>
              </>
            ) : (
              <ToolTextField
                id="timestamp-wall"
                label={t('tools.timestamp.wall')}
                value={draft.fields.wall ?? ''}
                error={
                  explained.ok || explained.error === 'overlap'
                    ? undefined
                    : failure(explained.error)
                }
                onChange={(value) => draft.update({ wall: value, choice: '' })}
              />
            )}
            <ToolTextField
              id="timestamp-zone"
              label={t('tools.timestamp.zone')}
              value={draft.fields.zone ?? ''}
              list="timestamp-zones"
              error={!explained.ok && explained.error === 'zone' ? failure('zone') : undefined}
              onChange={(value) => draft.update({ zone: value, choice: '' })}
            />
            <datalist id="timestamp-zones">
              {ZONES.map((zone) => (
                <option key={zone} value={zone} />
              ))}
            </datalist>
          </div>
        }
        output={
          <ToolOutput label={t('tools.output')} live>
            {explained.ok ? (
              <div className="flex flex-col gap-2 font-mono text-sm">
                <p>
                  {t('tools.timestamp.utc')}: {explained.view.utc}
                </p>
                <p>
                  {t('tools.timestamp.seconds')}: {explained.view.seconds}
                </p>
                <p>
                  {t('tools.timestamp.milliseconds')}: {explained.view.milliseconds}
                </p>
                <p>
                  {t('tools.timestamp.zoned')}: {explained.view.zone.local}{' '}
                  {explained.view.zone.offset}
                </p>
                <p>
                  {t('tools.timestamp.browser')}: {explained.view.browser.local}{' '}
                  {explained.view.browser.offset}
                </p>
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                <p>
                  {explained.error === 'overlap'
                    ? t('tools.timestamp.choice')
                    : failure(explained.error)}
                </p>
                {explained.choices?.map((choice) => (
                  <Button
                    key={choice.offset}
                    type="button"
                    variant="outline"
                    aria-pressed={draft.fields.choice === choice.offset}
                    onClick={() => draft.update({ choice: choice.offset })}
                  >
                    {t('tools.timestamp.useOffset', { offset: choice.offset })} {choice.utc}
                  </Button>
                ))}
              </div>
            )}
          </ToolOutput>
        }
      />
    </ToolScreen>
  );
}
