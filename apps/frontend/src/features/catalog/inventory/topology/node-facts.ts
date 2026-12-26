import type { TopologyLink } from '@homora/contracts';
import { t } from '@/i18n';
import type { NodeItem } from './tree';

function wirelessText(link: TopologyLink) {
  if (link.signalDbm !== null) return t('topo.wifiDbm', { value: link.signalDbm });
  if (link.signalPercent !== null) return t('topo.wifiPercent', { value: link.signalPercent });
  return t('topo.short.wireless');
}

/** How it hangs from its parent, or what it is when it hangs from nothing. */
export function nodeFacts({ node, link, below, folded }: NodeItem) {
  return [
    link
      ? link.kind === 'wireless'
        ? wirelessText(link)
        : t(`topo.short.${link.kind}`)
      : t(`topo.kind.${node.kind}`),
    link?.stale ? t('topo.expired') : '',
    node.status === 'offline' || node.status === 'stale' ? t(`topo.status.${node.status}`) : '',
    node.kind === 'access-point' || node.accessPoints.length > 0
      ? below > 0
        ? t('topo.below', { count: below })
        : ''
      : '',
    node.unregistered > 0 ? t('topo.more', { count: node.unregistered }) : '',
    folded ? t('topo.folded', { count: folded.count }) : '',
    folded?.offline ? t('topo.group.offline', { count: folded.offline }) : '',
  ]
    .filter(Boolean)
    .join(' · ');
}
