import {
  CHECK_INTERVAL_MAX,
  CHECK_INTERVAL_MIN,
  isCheckMatch,
  isCheckType,
  isExpectedStatus,
  type CheckType,
} from './services.js';
import { isCheckUrl, isDatabaseCheck, parseDatabaseAddress } from './check-addresses.js';

/**
 * A probe is something Homora monitors that has no dashboard card: a WAN address, an internal DNS
 * name, a TCP port. It is a monitor on its own, so it is checked, charted, alerted on and published
 * exactly like a card's monitor.
 *
 * The address is an `http(s)://host[:port]` URL, the same shape a card's monitoring address has: a
 * TCP probe of port 8080 is written `http://host:8080`, a ping or DNS probe `http://host`. Database
 * checks use their own scheme instead, such as `postgres://host:5432`.
 */
export type ProbeInput = {
  name: string;
  address: string;
  checkType?: CheckType;
  /** Seconds between checks; null restores the default. */
  checkInterval?: number | null;
  expectedStatus?: string | null;
  checkMatch?: string | null;
  allowPrivate?: boolean;
};

export type Probe = Required<Omit<ProbeInput, 'checkType'>> & {
  id: number;
  checkType: CheckType;
  /** Shown on the public status page. */
  isPublic: boolean;
  /**
   * When set, a failure of this probe can hold alerts for other monitors Homora checks itself
   * (ADR 0056). Not part of `ProbeInput`: imports and agent proposals never write it.
   */
  connectivityReference: boolean;
  /**
   * Set when a remote agent runs the check and reports it (ADR 0045). Its address is then empty:
   * it stays on the agent's host, and only the name can be edited here.
   */
  agent: { sourceId: string; name: string } | null;
};

export const PROBE_NAME_MAX = 80;
/** Group a probe appears under on the public status page. */
export const PROBES_GROUP = 'Connectivity';

export class ProbeValidationError extends Error {
  readonly code: 'invalid-name' | 'invalid-address' | 'invalid-option';
  constructor(code: 'invalid-name' | 'invalid-address' | 'invalid-option') {
    super(
      code === 'invalid-name'
        ? 'Provide a name.'
        : code === 'invalid-address'
          ? 'Provide an address without credentials, query or fragment: HTTP or HTTPS, or the database scheme of a database check.'
          : 'One of the check options is not valid.',
    );
    this.code = code;
  }
}

/** A connectivity reference was asked of a monitor that cannot be one (ADR 0056). */
export class ConnectivityReferenceError extends Error {
  readonly code = 'invalid-reference' as const;
  constructor() {
    super('Only a probe that Homora checks itself can be a connectivity reference.');
    this.name = 'ConnectivityReferenceError';
  }
}

/**
 * A reference is a probe Homora dials itself. A card has its own address on the dashboard, an
 * agent-fed probe is checked on the agent's host, and neither says whether Homora is offline.
 */
export function assertConnectivityReference(target: { probe: boolean; agentFed: boolean }) {
  if (!target.probe || target.agentFed) throw new ConnectivityReferenceError();
}

/** Normalizes a probe form; throws `ProbeValidationError` with a stable code. */
export function validateProbe(input: Partial<ProbeInput>): Required<ProbeInput> {
  const name = String(input.name ?? '').trim();
  if (!name || name.length > PROBE_NAME_MAX) throw new ProbeValidationError('invalid-name');
  const checkType = input.checkType ?? 'http';
  if (!isCheckType(checkType)) throw new ProbeValidationError('invalid-option');
  if (!isCheckUrl(input.address, checkType)) throw new ProbeValidationError('invalid-address');
  const interval = input.checkInterval ?? null;
  if (
    interval !== null &&
    !(
      Number.isSafeInteger(interval) &&
      interval >= CHECK_INTERVAL_MIN &&
      interval <= CHECK_INTERVAL_MAX
    )
  )
    throw new ProbeValidationError('invalid-option');
  const expectedStatus = input.expectedStatus ?? null;
  if (expectedStatus !== null && !isExpectedStatus(expectedStatus))
    throw new ProbeValidationError('invalid-option');
  const checkMatch = input.checkMatch ?? null;
  if (checkMatch !== null && !isCheckMatch(checkMatch))
    throw new ProbeValidationError('invalid-option');
  return {
    name,
    address: normalizeAddress(input.address, checkType),
    checkType,
    checkInterval: interval,
    expectedStatus: expectedStatus === null ? null : String(expectedStatus),
    checkMatch,
    allowPrivate: input.allowPrivate === true,
  };
}

/** `http://host/` and `http://host` are the same address; keep the shorter spelling. */
function normalizeAddress(address: string, type: CheckType) {
  if (isDatabaseCheck(type)) return parseDatabaseAddress(address, type)?.href ?? address;
  const url = new URL(address);
  return url.pathname === '/' ? url.href.slice(0, -1) : url.href;
}
