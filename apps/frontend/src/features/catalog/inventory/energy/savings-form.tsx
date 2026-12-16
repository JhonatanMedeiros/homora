import { Button } from '@homora/ui/button';
import { useState } from 'react';
import type { EnergyTotals } from '@homora/contracts';
import { t } from '@/i18n/index';
import { costText, kWhText } from './energy-format';
import { currencyOptions } from '../labels';
import { RecordFields, type FieldValues } from '../records/index';

export function SavingsForm({
  currency,
  pending,
  onCompare,
}: {
  currency: string;
  pending: boolean;
  onCompare: (input: { watts: string; hours: string; currency: string }) => void;
}) {
  const [values, setValues] = useState<FieldValues>({ watts: '', hours: '24', currency });
  return (
    <form
      aria-label={t('inventory.energy.whatIf')}
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        onCompare({ watts: values.watts!, hours: values.hours!, currency: values.currency! });
      }}
    >
      <RecordFields
        fields={[
          {
            name: 'watts',
            label: t('inventory.energy.watts'),
            required: true,
            inputMode: 'decimal',
          },
          {
            name: 'hours',
            label: t('inventory.energy.hours'),
            required: true,
            inputMode: 'decimal',
          },
          {
            name: 'currency',
            label: t('inventory.currency'),
            type: 'select',
            options: currencyOptions(),
          },
        ]}
        values={values}
        onChange={(name, value) => setValues((now) => ({ ...now, [name]: value }))}
      />
      <Button type="submit" disabled={pending || !values.watts || !values.currency}>
        {t('inventory.energy.compare')}
      </Button>
    </form>
  );
}

export function SavingsResult({
  current,
  proposed,
}: {
  current: EnergyTotals;
  proposed: EnergyTotals;
}) {
  return (
    <span className="flex flex-col">
      <span>
        {t('inventory.energy.now', { kwh: kWhText(current.kWh), cost: costText(current.costs) })}
      </span>
      <span>
        {t('inventory.energy.then', {
          kwh: kWhText(proposed.kWh),
          cost: costText(proposed.costs),
        })}
      </span>
    </span>
  );
}
