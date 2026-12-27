import { toast } from 'sonner';
import { networkDeviceRoutes, type NetworkDeviceDetail } from '@homora/contracts';
import { api } from '@/lib/api-client';
import { t } from '@/i18n';
import { profileOf, type DeviceDraft } from './device-draft';

export async function saveDevice(
  draft: DeviceDraft,
  target: { device?: NetworkDeviceDetail; from: string; sightingId?: number },
): Promise<{ uid: string }> {
  const { device, from, sightingId } = target;
  const profile = profileOf(draft);
  const record = { ...profile, name: draft.name, notes: draft.notes };
  if (device)
    return api.request(networkDeviceRoutes.update, {
      params: { uid: device.uid },
      body: { ...record, version: device.version },
    });
  const saved = from
    ? await api.request(networkDeviceRoutes.adopt, { params: { uid: from }, body: profile })
    : await api.request(networkDeviceRoutes.create, {
        body: { ...record, categoryUid: draft.categoryUid },
      });
  // The device exists either way, so a refused link is told apart from a refused save.
  if (sightingId !== undefined)
    await api
      .request(networkDeviceRoutes.link, { params: { uid: saved.uid, id: String(sightingId) } })
      .catch(() => toast.error(t('inventory.saveError')));
  return saved;
}
