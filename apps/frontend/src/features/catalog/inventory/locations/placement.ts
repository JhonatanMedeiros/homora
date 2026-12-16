import { inventoryAssetRoutes, inventoryRackRoutes } from '@homora/contracts';
import { api } from '@/lib/api-client';
import { t } from '@/i18n/index';

/** A whole number of rack units, refused before anything is sent. */
export function parseUnit(text: string | undefined) {
  const unit = Number((text ?? '').trim());
  if (!Number.isInteger(unit) || unit < 1 || unit > 100)
    throw new Error(t('inventory.racks.unitRange'));
  return unit;
}

/** The item's version is read at the moment of the change; a concurrent one is still refused. */
const versionOf = async (uid: string) =>
  (await api.request(inventoryAssetRoutes.get, { params: { uid }, query: {} })).version;

export async function place(
  uid: string,
  spot: { rackUid: string; startU: number; heightU: number },
) {
  return api.request(inventoryRackRoutes.place, {
    params: { uid },
    body: { ...spot, version: await versionOf(uid) },
  });
}

export async function unplace(uid: string) {
  return api.request(inventoryRackRoutes.unplace, {
    params: { uid },
    body: { version: await versionOf(uid) },
  });
}

/** `U3` for one unit, `U3–U4` for more. */
export const unitsLabel = (startU: number, heightU: number) =>
  heightU === 1 ? `U${startU}` : `U${startU}–U${startU + heightU - 1}`;
