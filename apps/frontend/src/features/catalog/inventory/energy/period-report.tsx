import { inventoryEnergyRoutes } from '@homora/contracts';
import { EmptyNote } from '@/components/empty-note';
import { useApiQuery } from '@/lib/server-state';
import { t } from '@/i18n/index';
import { costText, kWhText } from './energy-format';
import { EnergyRows } from './energy-rows';
import { formatDay } from '../labels';
import { RecordFields } from '../records/index';
import { Loaded, Section } from '../section';

export type Period = { from: string; to: string };

/** Estimates over one chosen period, with its own dates. */
export function PeriodReport({
  title,
  period,
  onPeriod,
}: {
  title: string;
  period: Period;
  onPeriod: (period: Period) => void;
}) {
  const valid = Boolean(period.from && period.to && period.from <= period.to);
  const query = useApiQuery(inventoryEnergyRoutes.report, { query: period }, { enabled: valid });
  return (
    <Section title={title}>
      <RecordFields
        fields={[
          { name: 'from', label: t('inventory.energy.periodFrom'), type: 'date' },
          { name: 'to', label: t('inventory.energy.periodTo'), type: 'date' },
        ]}
        values={period}
        onChange={(name, value) => onPeriod({ ...period, [name]: value })}
      />
      {valid ? (
        <Loaded query={query}>
          {(report) => (
            <>
              <p className="font-medium" aria-live="polite">
                {t('inventory.energy.total', {
                  from: formatDay(report.from),
                  to: formatDay(report.to),
                  kwh: kWhText(report.total.kWh),
                  cost: costText(report.total.costs),
                })}
              </p>
              {report.rows.length === 0 ? (
                <EmptyNote>{t('inventory.energy.noEquipment')}</EmptyNote>
              ) : (
                <EnergyRows report={report} />
              )}
            </>
          )}
        </Loaded>
      ) : (
        <p className="text-sm">{t('inventory.energy.invalidPeriod')}</p>
      )}
    </Section>
  );
}
