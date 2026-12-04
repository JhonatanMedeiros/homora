import type { Connection } from './api.ts';

/** The entry of the Keystore-backed store is meant to stay small. */
export const MAX_SERVERS = 5;
export const MAX_SERVER_NAME = 40;

const isConnection = (value: unknown): value is Connection => {
  const connection = value as Partial<Connection> | null;
  return typeof connection?.url === 'string' && typeof connection.token === 'string';
};

const named = ({ url, token }: Connection, name: unknown): Connection => {
  const text = typeof name === 'string' ? name.trim().slice(0, MAX_SERVER_NAME) : '';
  return text ? { url, token, name: text } : { url, token };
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
    ? list
        .filter((entry): entry is Connection => isConnection(entry))
        .map(({ url, token, name }) => named({ url, token }, name))
    : [];
}

export const serializeConnections = (connections: Connection[]) =>
  JSON.stringify({ connections });

export const sameConnection = (a: Connection | null, b: Connection) =>
  a?.url === b.url && a.token === b.token;

/** What a server is called: the chosen name, or the host of its address. */
export function serverName({ name, url }: Connection): string {
  if (name) return name;
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
}

/** Adds a server and puts it in use. The same address replaces its token and keeps its name. */
export function addConnection(list: readonly Connection[], added: Connection): Connection[] {
  const known = list.find((item) => item.url === added.url);
  const others = list.filter((item) => item.url !== added.url);
  return [named(added, added.name ?? known?.name), ...others].slice(0, MAX_SERVERS);
}

/** False when one more server would push another out. */
export const canAddServer = (list: readonly Connection[]) => list.length < MAX_SERVERS;

export const selectConnection = (list: readonly Connection[], url: string): Connection[] => [
  ...list.filter((item) => item.url === url),
  ...list.filter((item) => item.url !== url),
];

export const removeConnection = (list: readonly Connection[], url: string) =>
  list.filter((item) => item.url !== url);

/** An empty name goes back to the host of the address. */
export const renameConnection = (list: readonly Connection[], url: string, name: string) =>
  list.map((item) => (item.url === url ? named(item, name) : item));
