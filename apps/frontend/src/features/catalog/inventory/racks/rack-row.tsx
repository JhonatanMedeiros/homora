import { Link } from 'react-router';
import type { Rack } from '@homora/contracts';
import { t } from '@/i18n/index';
import { placeName } from '../locations/index';
import { TOUCH_LINK } from '../link-class';
import { rackPath } from '../paths';
import { UtilizationBar } from '../utilization-bar';

export function RackRow({ rack }: { rack: Rack }) {
  const percent = rack.heightU > 0 ? Math.round((rack.usedU / rack.heightU) * 100) : 0;
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-3">
      <div className="min-w-0 flex-1">
        <Link
          className={`font-medium underline-offset-4 hover:underline ${TOUCH_LINK}`}
          to={rackPath(rack.uid)}
        >
          {rack.name}
        </Link>
        <span className="block text-sm text-muted-foreground tabular-nums">
          {[
            placeName(rack.location),
            t('inventory.racks.usage', { used: rack.usedU, total: rack.heightU }),
            t('inventory.racks.largest', { units: rack.largestFreeU }),
          ]
            .filter(Boolean)
            .join(' · ')}
        </span>
      </div>
      <div className="flex w-36 shrink-0 items-center gap-2.5">
        <UtilizationBar percent={percent} className="flex-1" />
        <span className="w-9 text-right font-mono text-xs text-muted-foreground tabular-nums">
          {percent}%
        </span>
      </div>
    </li>
  );
}
