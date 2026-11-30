const TOKEN = /^hmd_[A-Za-z0-9_-]{20,}$/;

export const isTokenShaped = (token: string) => TOKEN.test(token);

/**
 * What the QR code of a new token holds, so the phone app can connect without typing. It is not a
 * link on purpose: a camera app cannot open it, and no other app can claim it.
 */
export const devicePairing = (url: string, token: string) =>
  JSON.stringify({ homora: 1, url, token });

/**
 * The address and token of a pairing code. Anything else, including a code of a later version,
 * gives null. The app still decides whether it accepts the address.
 */
export function readDevicePairing(text: string): { url: string; token: string } | null {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return null;
  }
  if (typeof value !== 'object' || value === null) return null;
  const { homora, url, token } = value as Record<string, unknown>;
  return homora === 1 &&
    typeof url === 'string' &&
    typeof token === 'string' &&
    isTokenShaped(token)
    ? { url, token }
    : null;
}
