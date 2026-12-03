/**
 * How the web reads a JSON answer: checked against the shape the caller depends on, never asserted
 * with `as`. A check names only what the caller dereferences, so fields a newer server adds pass
 * through untouched. A mismatch throws and is handled like any other failed read.
 */
export type Parse<T> = (value: unknown) => T;

type Kind = 'string' | 'number' | 'boolean' | 'array' | 'object';

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isKind = (value: unknown, kind: Kind) =>
  kind === 'array'
    ? Array.isArray(value)
    : kind === 'object'
      ? isRecord(value)
      : typeof value === kind;

const unexpected = () => new TypeError('Unexpected response shape');

/** An object whose listed fields have the given kinds. */
export function objectOf<T>(fields: Partial<Record<keyof T & string, Kind>> = {}): Parse<T> {
  const entries = Object.entries(fields) as [string, Kind][];
  return (value) => {
    if (!isRecord(value) || !entries.every(([key, kind]) => isKind(value[key], kind)))
      throw unexpected();
    return value as T;
  };
}

export function listOf<T>(item: Parse<T>): Parse<T[]> {
  return (value) => {
    if (!Array.isArray(value)) throw unexpected();
    return value.map(item);
  };
}

/** An object used as a map, such as statuses by service id. */
export function mapOf<T>(item: Parse<T>): Parse<Record<number, T>> {
  const record = objectOf<Record<number, unknown>>();
  return (value) => {
    const entries = record(value);
    for (const entry of Object.values(entries)) item(entry);
    return entries as Record<number, T>;
  };
}

export const readJson = async <T>(response: Pick<Response, 'json'>, parse: Parse<T>): Promise<T> =>
  parse(await response.json());

/** Fetch a JSON body and check its shape. A failed status is an error, like a shape mismatch. */
export async function getJson<T>(url: string, parse: Parse<T>, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init);
  if (!response.ok) throw new Error();
  return readJson(response, parse);
}
