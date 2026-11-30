import { parseDeviceStatus, type DeviceStatus } from '@homora/device-contract';

/** The last answer is kept with its server, so it is never shown as coming from another one. */
export const serializeAnswer = (url: string, status: DeviceStatus) =>
  JSON.stringify({ url, status });

export function parseAnswer(text: string | null, url: string): DeviceStatus | null {
  try {
    const value = JSON.parse(text ?? 'null') as { url?: unknown; status?: unknown } | null;
    return value?.url === url ? parseDeviceStatus(value.status) : null;
  } catch {
    return null;
  }
}
