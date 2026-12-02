/** Normalized read-only guest type shared by integrations and product workflows. */
export type GuestType = 'qemu' | 'lxc';

export const isNodeName = (value: unknown): value is string =>
  typeof value === 'string' && /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,62})$/.test(value);

export const isVmid = (value: unknown): value is number =>
  Number.isSafeInteger(value) && Number(value) >= 100 && Number(value) <= 999_999_999;

/** Optional "runs on" link from a card to a Proxmox guest. Stores ids only, never guest names. */
export type HostLink = { connectionId: number; node: string; vmid: number; type: GuestType };

/** Returns a normalized link, or null when the value is not a well-formed link. */
export function parseHostLink(value: unknown): HostLink | null {
  if (!value || typeof value !== 'object') return null;
  const { connectionId, node, vmid, type, ...rest } = value as Record<string, unknown>;
  if (Object.keys(rest).length > 0) return null;
  if (!Number.isSafeInteger(connectionId) || Number(connectionId) <= 0) return null;
  if (!isNodeName(node) || !isVmid(vmid) || (type !== 'qemu' && type !== 'lxc')) return null;
  return { connectionId: Number(connectionId), node, vmid, type };
}
