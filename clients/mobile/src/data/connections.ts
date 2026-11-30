import type { Connection } from './api.ts';

const isConnection = (value: unknown): value is Connection => {
  const connection = value as Partial<Connection> | null;
  return typeof connection?.url === 'string' && typeof connection.token === 'string';
};

/**
 * The stored connections, the one in use first. Version 0.8 stored a single object, which is read
 * as a list of one so that updating the app keeps the person connected.
 */
export function parseConnections(text: string | null): Connection[] {
  let value: unknown;
  try {
    value = JSON.parse(text ?? 'null');
  } catch {
    return [];
  }
  const list = (value as { connections?: unknown } | null)?.connections ?? [value];
  return Array.isArray(list)
    ? list.filter(isConnection).map(({ url, token }) => ({ url, token }))
    : [];
}

export const serializeConnections = (connections: Connection[]) =>
  JSON.stringify({ connections });

export const sameConnection = (a: Connection | null, b: Connection) =>
  a?.url === b.url && a.token === b.token;
