import { Input } from '@homora/ui/input';
import { INCIDENT_SCOPES, type TvIncidentSettings } from '@/features/workspace/tv/profiles/index';
import type { Catalog } from '@/features/workspace/tv/profiles/index';
import { t } from '@/i18n';
import { Choice, Field, Toggle } from './playback/index';
import { RefChecklist } from './ref-checklist';
import { TimeSpan } from './scheduling/index';

const SWITCHES = ['offline', 'degraded', 'automatic', 'manual', 'duringMaintenance'] as const;

type Props = {
  value: TvIncidentSettings;
  catalog: Catalog | null;
  onChange: (change: Partial<TvIncidentSettings>) => void;
};

/** Which problems are announced. */
export function IncidentFilters({ value, catalog, onChange }: Props) {
  return (
    <div className="flex flex-col gap-3">
      <Choice
        id="tv-incident-scope"
        label={t('tvSetup.incidents.scope')}
        value={value.scope}
        options={INCIDENT_SCOPES}
        name={(scope) => t(`tvSetup.incidents.scope.${scope}`)}
        onChange={(scope) => onChange({ scope })}
      />
      {catalog && (
        <>
          <RefChecklist
            legend={t('tvSetup.incidents.selected')}
            options={catalog.monitor}
            selected={value.selected}
            onChange={(selected) => onChange({ selected })}
          />
          <RefChecklist
            legend={t('tvSetup.incidents.groups')}
            options={catalog.group}
            selected={value.groups}
            onChange={(groups) => onChange({ groups })}
          />
        </>
      )}
      {SWITCHES.map((key) => (
        <Toggle
          key={key}
          id={`tv-incident-${key}`}
          label={t(`tvSetup.incidents.${key}`)}
          checked={value[key]}
          onChange={(on) => onChange({ [key]: on })}
        />
      ))}
      <Field id="tv-incident-minutes" label={t('tvSetup.incidents.minMinutes')}>
        <Input
          id="tv-incident-minutes"
          type="number"
          className="w-24"
          min={0}
          max={1440}
          value={value.minMinutes}
          onChange={(event) =>
            onChange({
              minMinutes: Math.min(1440, Math.max(0, Math.round(Number(event.target.value) || 0))),
            })
          }
        />
      </Field>
      <Toggle
        id="tv-incident-hours"
        label={t('tvSetup.incidents.hours')}
        checked={value.hours !== null}
        onChange={(on) => onChange({ hours: on ? { from: '08:00', to: '22:00' } : null })}
      />
      {value.hours && (
        <TimeSpan
          label={t('tvSetup.incidents.hours')}
          value={value.hours}
          onChange={(hours) => onChange({ hours })}
        />
      )}
    </div>
  );
}
