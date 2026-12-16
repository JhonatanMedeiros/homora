import { readDevicePairing } from '@homora/device-contract';
import { normalizeServerUrl, type Server } from '../../data/api.ts';

/** Reads the QR code of Settings › Devices, keeping only an address this app accepts. */
export function parsePairing(text: string, allowLocalHttp: boolean): Server | null {
  const code = readDevicePairing(text);
  if (!code) return null;
  const url = normalizeServerUrl(code.url, allowLocalHttp);
  return url ? { url, token: code.token } : null;
}
