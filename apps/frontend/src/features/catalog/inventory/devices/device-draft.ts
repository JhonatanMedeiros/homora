import type { DeviceProfileInput, DeviceSighting, NetworkDeviceDetail } from '@homora/contracts';
import { normalizeMac } from '@homora/shared';

export type DeviceDraft = {
  name: string;
  categoryUid: string;
  notes: string;
  icon: string;
  tags: string[];
  linkType: DeviceProfileInput['linkType'];
  deviceType: NetworkDeviceDetail['statedType'];
  /** One address per line, as typed. */
  macs: string;
  hostUid: string;
};

export type SetDraft = <K extends keyof DeviceDraft>(key: K, value: DeviceDraft[K]) => void;

export function initialDraft(device?: NetworkDeviceDetail, sighting?: DeviceSighting): DeviceDraft {
  if (device)
    return {
      name: device.name,
      categoryUid: '',
      notes: device.notes,
      icon: device.icon,
      tags: device.tags,
      linkType: device.linkType,
      deviceType: device.statedType,
      macs: device.macs
        .filter((item) => item.origin === 'typed')
        .map((item) => item.mac)
        .join('\n'),
      hostUid: device.host?.uid ?? '',
    };
  return {
    name: sighting?.hostname ?? '',
    categoryUid: '',
    notes: '',
    icon: '',
    tags: [],
    linkType: sighting?.linkType ?? 'unknown',
    deviceType: null,
    macs: '',
    hostUid: '',
  };
}

const typedMacs = (text: string) =>
  text
    .split(/[\n,;]+/u)
    .map((value) => value.trim())
    .filter(Boolean);

/** The first line that is not a hardware address, or null. */
export const invalidMac = (draft: DeviceDraft) =>
  typedMacs(draft.macs).find((value) => !normalizeMac(value)) ?? null;

export const profileOf = (draft: DeviceDraft): DeviceProfileInput => ({
  icon: draft.icon,
  tags: draft.tags,
  linkType: draft.linkType,
  deviceType: draft.deviceType,
  macs: typedMacs(draft.macs),
  hostUid: draft.hostUid || null,
});
