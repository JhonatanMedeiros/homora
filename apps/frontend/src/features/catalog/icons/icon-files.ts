import { ICON_BATCH_MAX, ICON_BATCH_MAX_BYTES, type IconFile } from '@homora/shared';

export const ICON_ACCEPT = '.png,.jpg,.jpeg,.webp,.svg';
export const ICON_PACK_ACCEPT = `${ICON_ACCEPT},.zip`;

const base64 = (bytes: Uint8Array) => {
  let binary = '';
  for (let at = 0; at < bytes.length; at += 0x8000)
    binary += String.fromCodePoint(...bytes.subarray(at, at + 0x8000));
  return btoa(binary);
};

/** Null when the choice is larger than the server takes, so nothing is read or sent. */
export async function readIconFiles(files: readonly File[]): Promise<IconFile[] | null> {
  const total = files.reduce((sum, file) => sum + file.size, 0);
  if (files.length === 0 || files.length > ICON_BATCH_MAX || total > ICON_BATCH_MAX_BYTES)
    return null;
  return Promise.all(
    files.map(async (file) => ({
      name: file.name.slice(0, 255),
      data: base64(new Uint8Array(await file.arrayBuffer())),
    })),
  );
}
