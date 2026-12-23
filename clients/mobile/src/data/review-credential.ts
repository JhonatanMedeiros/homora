import * as SecureStore from 'expo-secure-store';

const key = (pairing: string) => {
  if (!/^[A-Za-z0-9._-]{1,100}$/.test(pairing)) throw new Error('Invalid pairing');
  return `homora-review-${pairing}`;
};

/** Separate from Connection so it cannot enter widget or Wear OS synchronization. */
export async function saveReviewCredential(pairing: string, url: string, token: string) {
  if (!/^hmr_[A-Za-z0-9_-]{20,100}$/.test(token)) throw new Error('Invalid credential');
  await SecureStore.setItemAsync(key(pairing), JSON.stringify({ url, token }));
}

export async function loadReviewCredential(pairing: string, url: string): Promise<string | null> {
  try {
    const raw = await SecureStore.getItemAsync(key(pairing));
    const stored: unknown = JSON.parse(raw ?? 'null');
    if (typeof stored !== 'object' || stored === null || !('url' in stored) || !('token' in stored))
      return null;
    return stored.url === url && typeof stored.token === 'string' && /^hmr_[A-Za-z0-9_-]{20,100}$/.test(stored.token)
      ? stored.token
      : null;
  } catch {
    return null;
  }
}

export const forgetReviewCredential = (pairing: string) => SecureStore.deleteItemAsync(key(pairing));
