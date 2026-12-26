import type { DeviceCapacity } from './capacity.js';
import type { DeviceNetwork } from './network.js';
import { DEVICE_HOSTS_PATH } from './hosts.js';
import { DEVICE_INCIDENTS_PATH } from './incidents.js';
import { DEVICE_SERVICE_PATH } from './service-detail.js';

/**
 * `GET /api/device/status`. The version stays 1 while fields are only added: installed apps are
 * updated on their own schedule, so a newer server must keep answering what an older app reads,
 * and a newer app must accept an older server. Never add a value to an existing field.
 */
export const DEVICE_STATUS_PATH = '/api/device/status';

/** Every path a device token can read. The server opens exactly these without a web session. */
export const DEVICE_READ_PATHS: readonly string[] = [
  DEVICE_STATUS_PATH,
  DEVICE_SERVICE_PATH,
  DEVICE_INCIDENTS_PATH,
  DEVICE_HOSTS_PATH,
];

/** The watch app reads at most 1 MB; the server leaves out optional data to stay below this. */
export const DEVICE_STATUS_MAX_BYTES = 900_000;

export const AVAILABILITIES = ['available', 'unavailable', 'unknown'] as const;
export type Availability = (typeof AVAILABILITIES)[number];

/**
 * What the server can answer beyond the first version of the contract; an app ignores the names it
 * does not know. `cards`: groups, favorites, degraded state, icons and addresses. `service-detail`:
 * availability, latency and incidents of one service. `incidents`: outages and maintenance of all.
 * `hosts`: load of hosts and containers in trouble, offered only when a source of them exists.
 * `network`: the summary of the connectivity references.
 */
export const DEVICE_FEATURES = [
  'cards',
  'service-detail',
  'incidents',
  'hosts',
  'capacity',
  'heartbeats',
  'network',
] as const;
export type DeviceFeature = (typeof DEVICE_FEATURES)[number];

/** Groups come in the order of the web: by page, then by the group's place on it. */
export type DeviceGroup = { id: number; name: string };

/** Another address of a service, such as the one on the local network. */
export type DeviceLink = {
  name: string;
  /** Name of the link type chosen in the web, if any. */
  type: string | null;
  url: string;
};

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
  /** Online, but slower than the limit set for this service. */
  degraded: boolean;
  groupId: number | null;
  /** Place inside its group. */
  position: number;
  pinned: boolean;
  /** Place among the favorites when they were ordered by hand. */
  pinnedPosition: number | null;
  /** As stored: `brand:name`, `lucide:name`, an image address, an emoji or short text, or empty. */
  icon: string;
  /** The address of the card: `http` or `https`, without user or password. */
  url: string | null;
  links: DeviceLink[];
};

/** Passive monitor summary; no schedule, execution message or credential is sent. */
export type DeviceHeartbeat = {
  id: number;
  serviceId?: number | null;
  name: string;
  status: Availability;
  maintenance: boolean;
  lastCheckedAt: string | null;
  manuallyResolved: boolean;
};

export type DeviceStatus = {
  version: 1;
  generatedAt: string;
  /** Empty when the server is older than the features. */
  features: DeviceFeature[];
  /** `degraded` services are also counted in `online`. */
  summary: { total: number; online: number; offline: number; unknown: number; degraded: number };
  groups: DeviceGroup[];
  /** Offline first, then unknown, then online; by name inside each. */
  services: DeviceServiceStatus[];
  /**
   * Present and true when `services` is only the start of the list because the rest would not fit
   * in one answer; `summary` still counts every service. Absent on older servers and when the list
   * is complete.
   */
  servicesTruncated?: boolean;
  /** Omitted by older servers and when capacity is not configured. */
  capacity?: DeviceCapacity;
  /** Absent on older servers. Sent with no links when no reference was marked. */
  network?: DeviceNetwork;
  /** Absent on older servers. */
  heartbeats?: DeviceHeartbeat[];
  heartbeatsTruncated?: boolean;
};
