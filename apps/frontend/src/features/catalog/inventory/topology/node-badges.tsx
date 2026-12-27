import { Badge } from '@homora/ui/badge';
import { CircleCheck, CircleHelp, CircleX, Clock, TriangleAlert } from 'lucide-react';
import type { TopologyNode } from '@homora/contracts';
import { t } from '@/i18n';

const ICONS = { online: CircleCheck, offline: CircleX, stale: Clock, unknown: CircleHelp };

/** The state in words with a shape, so color is never what tells them apart. */
export function NodeBadges({ node }: { node: TopologyNode }) {
  const Icon = node.status ? ICONS[node.status] : null;
  return (
    <>
      {node.kind === 'internet' ? null : (
        <Badge variant="outline">{t(`topo.kind.${node.kind}`)}</Badge>
      )}
      {Icon ? (
        <Badge variant={node.status === 'offline' ? 'destructive' : 'secondary'}>
          <Icon aria-hidden="true" />
          {t(`topo.status.${node.status!}`)}
        </Badge>
      ) : null}
      {node.conflicts.length > 0 ? (
        <Badge variant="outline">
          <TriangleAlert aria-hidden="true" />
          {t('topo.review')}
        </Badge>
      ) : null}
    </>
  );
}
