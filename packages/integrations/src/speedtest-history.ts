/**
 * Past tests of a speed-test service, normalized. Only numbers, a status and a time: nothing that
 * names a provider, a server or an address.
 */
import type { SpeedtestStatus } from '@homora/shared';

export type { SpeedtestStatus } from '@homora/shared';

export type SpeedtestResult = {
  /** The service's own identifier of the test. */
  id: number;
  status: SpeedtestStatus;
  /** Unix milliseconds; null when the service gives no readable time. */
  at: number | null;
  /** Bits per second. Null when the test did not measure it, never zero for that. */
  downloadBps: number | null;
  uploadBps: number | null;
  pingMs: number | null;
  jitterMs: number | null;
};

export type SpeedtestHistoryQuery = {
  /** From 1, newest tests first. */
  page: number;
  /** Only tests created at or after this time, in Unix milliseconds. */
  since: number | null;
};

export type SpeedtestHistoryPage = {
  results: SpeedtestResult[];
  page: number;
  lastPage: number;
  total: number;
};
