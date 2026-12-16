import { inventoryEnergyRoutes } from '@homora/contracts';
import { EmptyNote } from '@/components/empty-note';
import { api } from '@/lib/api-client';
import { useApiQuery } from '@/lib/server-state';
import { t } from '@/i18n/index';
import { TariffForm } from './energy-forms';
import { formatDay } from '../labels';
import { RemoveEntry } from '../lifecycle/index';
import { Loaded, Section } from '../section';

export function TariffsSection() {
  const query = useApiQuery(inventoryEnergyRoutes.tariffs);
  return (
    <Loaded query={query}>
      {({ tariffs }) => (
        <Section title={t('inventory.energy.rates')} actions={<TariffForm />}>
          {tariffs.length === 0 ? <EmptyNote>{t('inventory.energy.noRate')}</EmptyNote> : null}
          <ul className="flex flex-col divide-y">
            {tariffs.map((tariff) => {
              const date = formatDay(tariff.effectiveFrom);
              return (
                <li key={tariff.id} className="flex flex-wrap items-center justify-between gap-2">
                  <span>
                    {t('inventory.energy.rateEntry', {
                      date,
                      currency: tariff.currency,
                      rate: tariff.rate,
                    })}
                  </span>
                  <RemoveEntry
                    label={t('inventory.energy.removeRate', { date, currency: tariff.currency })}
                    run={() =>
                      api.request(inventoryEnergyRoutes.removeTariff, {
                        params: { id: tariff.id },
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
