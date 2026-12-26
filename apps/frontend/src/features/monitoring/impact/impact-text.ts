import type { ImpactCause, ImpactNode, ImpactReport } from '@homora/contracts';
import { t } from '@/i18n';

export type NodeNames = (key: string | null) => string;

export function nodeName(node: ImpactNode | undefined, key: string | null): string {
  if (key === 'internet') return t('impact.internet');
  if (key === 'local-network') return t('impact.localNetwork');
  return node?.name ?? '';
}

/**
 * How a report names the monitor whose incident is being read, so that it is not offered as its
 * own cause. The key, not `serviceId`, which probes and heartbeats do not have.
 */
export const ownCauseKey = (monitorId: number) => `monitor:${monitorId}`;

export function nodePath(node: ImpactNode): string {
  if (node.serviceId !== null) return `/services/${node.serviceId}`;
  if (node.assetUid !== null) return `/inventory/assets/${node.assetUid}`;
  if (node.type === 'heartbeat') return '/manage/heartbeats';
  if (node.type === 'internet') return '/network/internet';
  return node.type === 'local-network' ? '/network' : '/manage/probes';
}

export function supportText(item: ImpactCause['supporting'][number], name: NodeNames) {
  if (item.code === 'checks-held' || item.code === 'failed-together')
    return t(`impact.support.${item.code}`, { count: item.count ?? 0 });
  return t(`impact.support.${item.code}`, { name: name(item.key) });
}

export function contraryText(item: ImpactCause['contrary'][number], name: NodeNames) {
  if (item.key === null) return t('impact.against.others', { count: item.count ?? 0 });
  return t(`impact.against.${item.code}`, { name: name(item.key) });
}

export const unknownText = (item: ImpactCause['unknown'][number], name: NodeNames) =>
  t(`impact.unknown.${item.code}`, { name: name(item.key) });

export const gapText = (gap: ImpactReport['gaps'][number]) => t(`impact.gap.${gap}`);
