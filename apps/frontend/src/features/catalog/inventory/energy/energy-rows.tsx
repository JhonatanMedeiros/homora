import { Link } from 'react-router';
import type { EnergyReport, EnergyRow } from '@homora/contracts';
import { CompactBreakdown } from '@/components/compact-breakdown';
import { t } from '@/i18n/index';
import { costText, kWhText } from './energy-format';
import { formatDay } from '../labels';
import { assetPath } from '../paths';
import { SavingsDialog } from './savings-dialog';
import { TOUCH_LINK } from '../link-class';

/** Why a number is smaller than it might be: unknown, unpriced or counted elsewhere. */
function caveats(row: EnergyRow) {
  return [
    row.includedIn ? t('inventory.energy.includedIn', { name: row.includedIn }) : '',
    row.missingDays > 0 ? t('inventory.energy.missing', { count: row.missingDays }) : '',
    row.unpricedDays > 0 ? t('inventory.energy.unpriced', { count: row.unpricedDays }) : '',
    row.countedDays === 0 && !row.includedIn ? t('inventory.energy.notCounted') : '',
  ].filter(Boolean);
}

/** No estimate for what does not count, and no zero for what nobody typed. */
function estimate(row: EnergyRow) {
  if (row.countedDays === 0 || row.includedIn) return null;
  if (row.missingDays === row.countedDays) return t('inventory.energy.noData');
  return `${t('inventory.energy.estimated')}: ${kWhText(row.kWh)} · ${costText(row.costs)}`;
}

export function EnergyRows({ report }: { report: EnergyReport }) {
  return (
    <div className="flex flex-col gap-3">
      <CompactBreakdown
        title={t('inventory.energy.breakdown')}
        totalLabel={kWhText(report.total.kWh)}
        items={report.rows
          .filter((row) => !row.includedIn && row.countedDays > 0 && row.kWh > 0)
          .map((row) => ({
            id: row.assetUid,
            label: row.name,
            value: row.kWh,
            displayValue: kWhText(row.kWh),
            to: assetPath(row.assetUid),
          }))}
      />
      <ul className="flex flex-col divide-y">
        {report.rows.map((row) => (
          <li key={row.assetUid} className="flex flex-wrap items-center justify-between gap-2 py-2">
            <div className="min-w-0">
              <Link
                className={`font-medium break-words underline-offset-4 hover:underline ${TOUCH_LINK}`}
                to={assetPath(row.assetUid)}
              >
                {row.name}
              </Link>
              <span className="block text-sm">{estimate(row)}</span>
              {row.measured ? (
                <span className="block text-sm">
                  {t('inventory.energy.measuredOn', {
                    date: formatDay(row.measured.readOn),
                    watts: row.measured.watts,
                  })}
                </span>
              ) : null}
              {caveats(row).map((line) => (
                <span key={line} className="block text-sm text-muted-foreground">
                  {line}
                </span>
              ))}
            </div>
            <SavingsDialog row={row} period={report} />
          </li>
        ))}
      </ul>
    </div>
  );
}
