import type { EnergyTotals } from '@homora/contracts';
import { addDays } from '@homora/shared';
import { formatNumber, t } from '@/i18n/index';
import { formatMoney, localToday } from '../labels';

export const kWhText = (value: number) => `${formatNumber(value)} kWh`;

export const costText = (costs: EnergyTotals['costs']) =>
  costs.length > 0
    ? costs.map((cost) => formatMoney(cost.amount, cost.currency)).join(' + ')
    : t('inventory.energy.noCost');

/** The last thirty days, today included. */
export const lastMonth = () => ({ from: addDays(localToday(), -29), to: localToday() });
