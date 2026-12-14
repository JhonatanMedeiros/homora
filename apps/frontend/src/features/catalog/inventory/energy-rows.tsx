import { Link } from 'react-router';
import type { EnergyReport, EnergyRow } from '@homora/contracts';
import { t } from '@/i18n';
import { costText, kWhText } from './energy-format';
import { formatDay } from './labels';
import { assetPath } from './paths';
import { SavingsDialog } from './savings-dialog';

/** Why a number is smaller than it might be: unknown, unpriced or counted elsewhere. */
function caveats(row: EnergyRow) {
  return [
    row.includedIn ? t('inventory.energy.includedIn', { name: row.includedIn }) : '',
    row.missingDays > 0 ? t('inventory.energy.missing', { count: row.missingDays }) : '',
    row.unpricedDays > 0 ? t('inventory.energy.unpriced', { count: row.unpricedDays }) : '',
    row.countedDays === 0 && !row.includedIn ? t('inventory.energy.notCounted') : '',
  ].filter(Boolean);
}

export function EnergyRows({ report }: { report: EnergyReport }) {
  return (
    <ul className="flex flex-col divide-y">
      {report.rows.map((row) => (
        <li key={row.assetUid} className="flex flex-wrap items-center justify-between gap-2 py-2">
          <div className="min-w-0">
            <Link
              className="font-medium break-words underline-offset-4 hover:underline"
              to={assetPath(row.assetUid)}
            >
              {row.name}
            </Link>
            <span className="block text-sm">
              {t('inventory.energy.estimated')}: {kWhText(row.kWh)} · {costText(row.costs)}
            </span>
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
  );
}
