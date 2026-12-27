import type { Topology, TopologyLink, TopologyNode } from '@homora/contracts';
import { formatShortDateTime, t } from '@/i18n';
import { devicePath } from '../devices/index';
import { assetPath, subnetPath, networkPath } from '../paths';

/** The page of what a node stands for. An access point nobody identified is in the Wi-Fi view. */
export function nodePath({ kind, uid, serviceId }: TopologyNode) {
  if (kind === 'device') return devicePath(uid!);
  if (kind === 'equipment') return assetPath(uid!);
  if (kind === 'subnet') return subnetPath(uid!);
  if (kind === 'vlan') return networkPath;
  if (kind === 'access-point') return '/network/wifi';
  if (kind === 'internet') return '/network/internet';
  return serviceId === null ? '/manage/probes' : `/services/${serviceId}`;
}

export const linkText = (link: TopologyLink, to: TopologyNode) =>
  t(`topo.link.${link.kind}`, { name: to.name, label: link.label });

/** Who says it, and whether anybody confirmed it. */
export const originText = ({ origin, confirmation, source }: TopologyLink) =>
  origin === 'source'
    ? t(confirmation === 'derived' ? 'topo.from.derived' : 'topo.from.observed', {
        source: source!.name,
      })
    : t(`topo.from.${origin}`);

/** A source dates what it lists, which says nothing about when that became this link. */
function startText({ since, reportedSince, origin, kind, source }: TopologyLink) {
  if (reportedSince !== null)
    return t(kind === 'address' ? 'topo.reportedAddress' : 'topo.reportedAccessPoint', {
      source: source!.name,
      time: formatShortDateTime(reportedSince),
    });
  if (since === null) return t('topo.noSince');
  // Records that only keep their last edit give a lower bound.
  const lowerBound = origin === 'device-host' || origin === 'address-plan';
  return t(lowerBound ? 'topo.atLeastSince' : 'topo.since', { time: formatShortDateTime(since) });
}

export function validityText(link: TopologyLink) {
  const { seenAt, stale } = link;
  return [
    startText(link),
    seenAt === null ? '' : t('topo.seen', { time: formatShortDateTime(seenAt) }),
    stale ? t('topo.expired') : '',
  ]
    .filter(Boolean)
    .join(' · ');
}

export const nodesById = (data: Topology) => new Map(data.nodes.map((node) => [node.id, node]));
