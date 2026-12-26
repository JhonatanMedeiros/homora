import type { TopologyLink } from '@homora/contracts';
import { t } from '@/i18n';
import type { NodeItem } from './tree';

function wirelessText(link: TopologyLink) {
  if (link.signalDbm !== null) return t('topo.wifiDbm', { value: link.signalDbm });
  if (link.signalPercent !== null) return t('topo.wifiPercent', { value: link.signalPercent });
  return t('topo.short.wireless');
}

/**
 * The lines a box says under its name. What is wrong comes first, on a line of its own, because a
 * narrow box cuts the end of a line; a second warning gets another. Then how it hangs from its
 * parent, or what it is when it hangs from nothing.
 */
export function nodeFacts({ node, link, below, folded }: NodeItem): string[] {
  // A stale node on a stale link says so once.
  const warnings = [
    ...new Set(
      [
        node.status === 'offline' || node.status === 'stale' ? t(`topo.status.${node.status}`) : '',
        folded?.offline ? t('topo.group.offline', { count: folded.offline }) : '',
        node.unregistered > 0 ? t('topo.more', { count: node.unregistered }) : '',
        link?.stale ? t('topo.expired') : '',
      ].filter(Boolean),
    ),
  ];
  const rest = [
    link
      ? link.kind === 'wireless'
        ? wirelessText(link)
        : t(`topo.short.${link.kind}`)
      : t(`topo.kind.${node.kind}`),
    (node.kind === 'access-point' || node.accessPoints.length > 0) && below > 0
      ? t('topo.below', { count: below })
      : '',
    folded ? t('topo.folded', { count: folded.count }) : '',
  ].filter(Boolean);
  const [first = '', ...others] = warnings;
  return [first, others.join(' · '), rest.join(' · ')].filter(Boolean);
}
