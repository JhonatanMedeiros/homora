import type { Availability } from './monitoring.js';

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

/** The only API path a device token can read. Native apps copy this contract (ADR 0034). */
export const DEVICE_STATUS_PATH = '/api/device/status';

export type DeviceServiceStatus = {
  id: number;
  name: string;
  status: Availability;
  /** The service is inside a maintenance window, so it is not being checked. */
  maintenance: boolean;
  lastCheckedAt: string | null;
  /** Start of the open incident, when there is one. */
  downSince: string | null;
  latencyMs: number | null;
};

export type DeviceStatus = {
  version: 1;
  generatedAt: string;
  summary: { total: number; online: number; offline: number; unknown: number };
  /** Offline first, then unknown, then online; by name inside each. */
  services: DeviceServiceStatus[];
};
