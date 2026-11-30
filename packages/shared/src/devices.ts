/** A phone or watch app allowed to read the status of the services. The token is never listed. */
export type Device = {
  id: string;
  name: string;
  createdAt: number;
  lastUsedAt: number | null;
};

/** Returned once, when the device is created. */
export type IssuedDevice = Device & { token: string };

export const DEVICE_LIMIT = 20;
export const DEVICE_NAME_MAX = 60;

// What the apps read is defined for them in `@homora/device-contract` (ADR 0037).
export { devicePairing } from '@homora/device-contract';
