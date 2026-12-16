import { inventoryEnergyRoutes, type Consumption } from '@homora/contracts';
import { api } from '@/lib/api-client';
import { t } from '@/i18n/index';
import { FormDialog } from '../form-dialog';
import { currencyOptions, localToday } from '../labels';
import type { FieldSpec } from '../records/index';

const date = (name: string, label: string): FieldSpec => ({
  name,
  label,
  type: 'date',
  required: true,
});
const decimal = (name: string, label: string, hint?: string): FieldSpec => ({
  name,
  label,
  hint,
  inputMode: 'decimal',
});
const currencyField = (): FieldSpec => ({
  name: 'currency',
  label: t('inventory.currency'),
  type: 'select',
  options: [{ value: '', label: t('inventory.none') }, ...currencyOptions()],
});

/** A new figure from a date on; the earlier ones keep applying before it. */
export function ConsumptionForm({ uid, last }: { uid: string; last?: Consumption }) {
  return (
    <FormDialog
      trigger={t('inventory.energy.addUse')}
      title={t('inventory.energy.addUse')}
      description={t('inventory.energy.addUseHint')}
      success={t('inventory.saved')}
      fields={[
        date('effectiveFrom', t('inventory.energy.from')),
        decimal('watts', t('inventory.energy.watts'), t('inventory.energy.blankUnknown')),
        decimal('hours', t('inventory.energy.hours'), t('inventory.energy.hoursHint')),
        currencyField(),
      ]}
      initial={{
        effectiveFrom: localToday(),
        watts: last?.watts ?? '',
        hours: last?.hours ?? '24',
        currency: last?.currency ?? '',
      }}
      submit={(values) =>
        api.request(inventoryEnergyRoutes.setConsumption, {
          params: { uid },
          body: {
            effectiveFrom: values.effectiveFrom!,
            watts: values.watts?.trim() || null,
            hours: values.hours?.trim() || null,
            currency: values.currency || null,
          },
        })
      }
    />
  );
}

export function ReadingForm({ uid }: { uid: string }) {
  return (
    <FormDialog
      trigger={t('inventory.energy.addReading')}
      title={t('inventory.energy.addReading')}
      description={t('inventory.energy.addReadingHint')}
      success={t('inventory.saved')}
      fields={[
        date('readOn', t('inventory.energy.readOn')),
        { ...decimal('watts', t('inventory.energy.watts')), required: true },
        { name: 'note', label: t('inventory.parts.note'), maxLength: 120 },
      ]}
      initial={{ readOn: localToday() }}
      submit={(values) =>
        api.request(inventoryEnergyRoutes.addReading, {
          params: { uid },
          body: { readOn: values.readOn!, watts: values.watts!.trim(), note: values.note ?? '' },
        })
      }
    />
  );
}

export function TariffForm() {
  return (
    <FormDialog
      trigger={t('inventory.energy.addRate')}
      title={t('inventory.energy.addRate')}
      description={t('inventory.energy.addRateHint')}
      success={t('inventory.saved')}
      fields={[
        { ...currencyField(), required: true },
        date('effectiveFrom', t('inventory.energy.from')),
        { ...decimal('rate', t('inventory.energy.rate')), required: true },
      ]}
      initial={{ effectiveFrom: localToday() }}
      submit={(values) =>
        api.request(inventoryEnergyRoutes.setTariff, {
          body: {
            currency: values.currency!,
            effectiveFrom: values.effectiveFrom!,
            rate: values.rate!.trim(),
          },
        })
      }
    />
  );
}
