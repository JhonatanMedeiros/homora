import { inventoryEnergyRoutes, type Asset } from '@homora/contracts';
import { EmptyNote } from '@/components/empty-note';
import { api } from '@/lib/api-client';
import { useApiQuery } from '@/lib/server-state';
import { t } from '@/i18n/index';
import { ConsumptionForm, ReadingForm } from './energy-forms';
import { formatDay } from '../labels';
import { RemoveEntry } from '../lifecycle/index';
import { Loaded, Section } from '../section';

export function EnergySection({ asset }: { asset: Asset }) {
  const query = useApiQuery(inventoryEnergyRoutes.asset, { params: { uid: asset.uid } });
  return (
    <Loaded query={query}>
      {({ consumption, readings }) => (
        <Section
          title={t('inventory.view.energy')}
          actions={
            asset.archived ? undefined : (
              <>
                <ConsumptionForm uid={asset.uid} last={consumption[0]} />
                <ReadingForm uid={asset.uid} />
              </>
            )
          }
        >
          {consumption.length + readings.length === 0 ? (
            <EmptyNote>{t('inventory.energy.noFigures')}</EmptyNote>
          ) : null}
          <ul aria-label={t('inventory.energy.estimated')} className="flex flex-col divide-y">
            {consumption.map((entry) => {
              const date = formatDay(entry.effectiveFrom);
              return (
                <li key={entry.id} className="flex flex-wrap items-center justify-between gap-2">
                  <span>
                    {t('inventory.energy.entry', {
                      date,
                      watts: entry.watts ?? t('inventory.unknown'),
                      hours: entry.hours ?? t('inventory.unknown'),
                    })}
                    {entry.currency ? ` · ${entry.currency}` : ''}
                  </span>
                  <RemoveEntry
                    label={t('inventory.energy.removeUse', { date })}
                    run={() =>
                      api.request(inventoryEnergyRoutes.removeConsumption, {
                        params: { id: entry.id },
                      })
                    }
                  />
                </li>
              );
            })}
          </ul>
          <ul aria-label={t('inventory.energy.measured')} className="flex flex-col divide-y">
            {readings.map((reading) => {
              const date = formatDay(reading.readOn);
              return (
                <li key={reading.id} className="flex flex-wrap items-center justify-between gap-2">
                  <span className="min-w-0 break-words">
                    {t('inventory.energy.measuredOn', { date, watts: reading.watts })}
                    {reading.note ? ` · ${reading.note}` : ''}
                  </span>
                  <RemoveEntry
                    label={t('inventory.energy.removeReading', { date })}
                    run={() =>
                      api.request(inventoryEnergyRoutes.removeReading, {
                        params: { id: reading.id },
                      })
                    }
                  />
                </li>
              );
            })}
          </ul>
        </Section>
      )}
    </Loaded>
  );
}
