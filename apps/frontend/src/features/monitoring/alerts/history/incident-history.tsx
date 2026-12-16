import { useState } from 'react';
import { alertControls } from '@homora/contracts';
import { Field, FieldLabel } from '@homora/ui/field';
import { FormSelect, FormSelectOption } from '@/components/form-select';
import { t } from '@/i18n/index';
import { useApiQuery } from '@/lib/server-state';
import { HistoryFrame } from './history-frame';
import { IncidentRow } from './incident-row';
import { useHistoryCursor } from './use-history-cursor';
import { MeasurementIncidentHistory } from './measurement-incident-history';

type IncidentFilter = 'open' | 'acknowledged' | 'resolved' | 'all';
const filters: IncidentFilter[] = ['open', 'acknowledged', 'resolved', 'all'];

function IncidentPage({ state }: { state: IncidentFilter }) {
  const cursor = useHistoryCursor();
  const query = useApiQuery(alertControls.incidents, {
    query: { state, limit: 20, before: cursor.before },
  });
  return (
    <HistoryFrame
      cursor={cursor}
      pending={query.isPending}
      error={query.isError}
      retry={() => void query.refetch()}
      next={query.data?.nextBefore ?? null}
      empty="alertCenter.incident.none"
    >
      {(query.data?.items ?? []).map((entry) => (
        <IncidentRow key={entry.id} entry={entry} />
      ))}
    </HistoryFrame>
  );
}

export function IncidentHistory() {
  const [state, setState] = useState<IncidentFilter>('open');
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground">{t('alertCenter.incident.ackHint')}</p>
      <Field className="w-full sm:w-64">
        <FieldLabel htmlFor="alert-incident-filter">{t('alertCenter.incidentFilter')}</FieldLabel>
        <FormSelect
          id="alert-incident-filter"
          value={state}
          onChange={(event) => {
            if (filters.includes(event.target.value as IncidentFilter))
              setState(event.target.value as IncidentFilter);
          }}
        >
          {filters.map((filter) => (
            <FormSelectOption key={filter} value={filter}>
              {t(`alertCenter.incident.${filter}`)}
            </FormSelectOption>
          ))}
        </FormSelect>
      </Field>
      <section className="flex flex-col gap-3" aria-labelledby="service-incidents-title">
        <h2 id="service-incidents-title" className="text-base font-semibold">
          {t('alertCenter.measurement.services')}
        </h2>
        <IncidentPage key={state} state={state} />
      </section>
      <MeasurementIncidentHistory key={state} state={state} />
    </div>
  );
}
