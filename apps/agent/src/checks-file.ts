import {
  AGENT_CHECKS_MAX,
  AGENT_CHECKS_VERSION,
  CHECK_INTERVAL_DEFAULT,
  isAgentCheckKey,
  ProbeValidationError,
  validateProbe,
  type CheckType,
} from '@homora/shared';

/** Largest checks file the agent reads. */
export const CHECKS_FILE_MAX_BYTES = 256 * 1024;

/** One check as the agent runs it. Address and match never leave the host. */
export type AgentCheck = {
  key: string;
  name: string;
  type: CheckType;
  address: string;
  interval: number;
  expectedStatus: string | null;
  match: string | null;
};

/**
 * A mistake in the configuration or the checks file. The message names the entry and the field, never the address or
 * match text, so it is safe to log.
 */
export class ConfigurationError extends Error {}

const FIELDS = new Set(['key', 'name', 'type', 'address', 'interval', 'expectedStatus', 'match']);
const PROBE_FIELDS = {
  'invalid-name': 'name',
  'invalid-address': 'address',
  'invalid-option': 'type, interval, expectedStatus or match',
} as const;
const isRecord = (value: unknown): value is Record<string, unknown> =>
  Boolean(value) && typeof value === 'object' && !Array.isArray(value);

/** The `checks` list of a well-formed file, before each entry is checked. */
function readEntries(text: string): unknown[] {
  if (Buffer.byteLength(text) > CHECKS_FILE_MAX_BYTES)
    throw new ConfigurationError('Checks file is larger than 256 KiB.');
  let document: unknown;
  try {
    document = JSON.parse(text);
  } catch {
    throw new ConfigurationError('Checks file is not valid JSON.');
  }
  if (!isRecord(document) || document.version !== AGENT_CHECKS_VERSION)
    throw new ConfigurationError(`Checks file must have "version": ${AGENT_CHECKS_VERSION}.`);
  if (Object.keys(document).some((field) => field !== 'version' && field !== 'checks'))
    throw new ConfigurationError('Checks file has a field other than "version" and "checks".');
  const entries = document.checks;
  if (!Array.isArray(entries)) throw new ConfigurationError('Checks file needs a "checks" list.');
  if (entries.length > AGENT_CHECKS_MAX)
    throw new ConfigurationError(`Checks file has more than ${AGENT_CHECKS_MAX} checks.`);
  return entries;
}

/** Applies the probe rules to one entry whose fields have the right kinds. */
function toCheck(entry: Record<string, unknown>, key: string, where: string): AgentCheck {
  try {
    const probe = validateProbe({
      name: entry.name as string,
      address: entry.address as string,
      checkType: entry.type as CheckType,
      checkInterval: (entry.interval as number | undefined) ?? null,
      expectedStatus: (entry.expectedStatus as string | undefined) ?? null,
      checkMatch: (entry.match as string | undefined) ?? null,
    });
    if ((probe.checkType === 'keyword' || probe.checkType === 'json') && probe.checkMatch === null)
      throw new ConfigurationError(`${where}: "${probe.checkType}" needs a match.`);
    return {
      key,
      name: probe.name,
      type: probe.checkType,
      address: probe.address,
      interval: probe.checkInterval ?? CHECK_INTERVAL_DEFAULT,
      expectedStatus: probe.expectedStatus,
      match: probe.checkMatch,
    };
  } catch (error) {
    if (error instanceof ProbeValidationError)
      throw new ConfigurationError(`${where}: invalid ${PROBE_FIELDS[error.code]}.`);
    throw error;
  }
}

function parseEntry(entry: unknown, index: number, keys: Set<string>): AgentCheck {
  const where = (key?: string) => `checks[${index}]${key ? ` (${key})` : ''}`;
  if (!isRecord(entry)) throw new ConfigurationError(`${where()}: not an object.`);
  if (!isAgentCheckKey(entry.key))
    throw new ConfigurationError(
      `${where()}: invalid key; use lowercase letters, digits and hyphens.`,
    );
  const key = entry.key;
  if (keys.has(key)) throw new ConfigurationError(`${where(key)}: key used twice.`);
  keys.add(key);
  const unknown = Object.keys(entry).find((field) => !FIELDS.has(field));
  if (unknown) throw new ConfigurationError(`${where(key)}: unknown field "${unknown}".`);
  for (const field of ['name', 'address', 'type', 'match'] as const)
    if (entry[field] !== undefined && typeof entry[field] !== 'string')
      throw new ConfigurationError(`${where(key)}: invalid ${field}.`);
  if (entry.interval !== undefined && !Number.isSafeInteger(entry.interval))
    throw new ConfigurationError(`${where(key)}: invalid interval.`);
  return toCheck(entry, key, where(key));
}

/** Parses and validates the whole file with the probe rules, or throws one `ConfigurationError`. */
export function parseChecksFile(text: string): AgentCheck[] {
  const keys = new Set<string>();
  return readEntries(text).map((entry, index) => parseEntry(entry, index, keys));
}
