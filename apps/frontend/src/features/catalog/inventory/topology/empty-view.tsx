/** A view with nothing to show says what would fill it, and leads there. */
import { Link } from 'react-router';
import { Button } from '@homora/ui/button';
import type { TopologyView } from '@homora/shared';
import { EmptyNote } from '@/components/empty-note';
import { t } from '@/i18n';
import { devicesPath } from '../devices/index';
import { networkPath } from '../paths';

const EMPTY_ACTIONS = {
  physical: [devicesPath, 'topo.openDevices'],
  logical: [networkPath, 'topo.openPlan'],
  services: ['/services', 'topo.openServices'],
} as const;

export function EmptyView({ view }: { view: TopologyView }) {
  const [path, label] = EMPTY_ACTIONS[view];
  return (
    <div className="flex flex-col items-start gap-2">
      <EmptyNote>{t(`topo.empty.${view}`)}</EmptyNote>
      <Button asChild variant="outline" className="pointer-coarse:h-11">
        <Link to={path}>{t(label)}</Link>
      </Button>
    </div>
  );
}
