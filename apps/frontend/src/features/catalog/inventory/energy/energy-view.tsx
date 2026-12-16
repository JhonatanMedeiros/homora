import { Button } from '@homora/ui/button';
import { useState } from 'react';
import { addDays } from '@homora/shared';
import { t } from '@/i18n/index';
import { lastMonth } from './energy-format';
import { PeriodReport, type Period } from './period-report';
import { TariffsSection } from './tariffs-section';

export function EnergyView() {
  const [period, setPeriod] = useState<Period>(lastMonth);
  const [compared, setCompared] = useState<Period | null>(null);
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground">{t('inventory.energy.assumptions')}</p>
      <TariffsSection />
      <PeriodReport title={t('inventory.energy.period')} period={period} onPeriod={setPeriod} />
      <Button
        type="button"
        variant="outline"
        className="self-start"
        aria-pressed={compared !== null}
        onClick={() =>
          setCompared(
            compared ? null : { from: addDays(period.from, -30), to: addDays(period.from, -1) },
          )
        }
      >
        {t('inventory.energy.comparePeriods')}
      </Button>
      {compared ? (
        <PeriodReport
          title={t('inventory.energy.otherPeriod')}
          period={compared}
          onPeriod={setCompared}
        />
      ) : null}
    </div>
  );
}
