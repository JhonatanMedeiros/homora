import type { Connection, Server } from './api.ts';

/** The entry of the Keystore-backed store is meant to stay small. */
export const MAX_SERVERS = 5;
export const MAX_SERVER_NAME = 40;

/** As stored: versions before pairing ids kept no `id`. */
export type StoredConnection = Server & { id?: string };

const isConnection = (value: unknown): value is StoredConnection => {
  const connection = value as Partial<Connection> | null;
  return typeof connection?.url === 'string' && typeof connection.token === 'string';
};

const named = <T extends Server>(connection: T, name: unknown): T => {
  const { name: _previous, ...rest } = connection;
  const text = typeof name === 'string' ? name.trim().slice(0, MAX_SERVER_NAME) : '';
  return (text ? { ...rest, name: text } : rest) as T;
};

/** A new id for a pairing. It only has to differ from the others on this phone. */
export const newPairingId = () =>
  `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

/**
 * The stored connections, the one in use first. Version 0.8 stored a single object, which is read
 * as a list of one so that updating the app keeps the person connected.
 */
export function parseConnections(text: string | null): StoredConnection[] {
  let value: unknown;
  try {
    value = JSON.parse(text ?? 'null');
  } catch {
    return [];
  }
  const list = (value as { connections?: unknown } | null)?.connections ?? [value];
  return Array.isArray(list)
    ? list
        .filter((entry): entry is StoredConnection => isConnection(entry))
        .map(({ url, token, name, id }) =>
          named(typeof id === 'string' && id ? { url, token, id } : { url, token }, name),
        )
    : [];
}

/** Gives an id to every entry stored without one. `added` lists them, to move what was theirs. */
export function identify(list: readonly StoredConnection[], newId: () => string = newPairingId) {
  const added: Connection[] = [];
  const connections = list.map((entry): Connection => {
    if (entry.id) return { ...entry, id: entry.id };
    const identified = { ...entry, id: newId() };
    added.push(identified);
    return identified;
  });
  return { connections, added };
}

export const serializeConnections = (connections: readonly StoredConnection[]) =>
  JSON.stringify({
    connections: connections.map(({ url, token, name, id }) => ({
      url,
      token,
      ...(name === undefined ? {} : { name }),
      ...(id === undefined ? {} : { id }),
    })),
  });

export const sameConnection = (a: Connection | null, b: Connection) =>
  a?.id === b.id && a.url === b.url && a.token === b.token;

/** What a server is called: the chosen name, or the host of its address. */
export function serverName({ name, url }: Connection): string {
  if (name) return name;
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
}

/**
 * Adds a server and puts it in use. The same address replaces its token and keeps its name; a new
 * token is a new pairing, because the address may now be another installation.
 */
export function addConnection(
  list: readonly Connection[],
  added: Server,
  newId: () => string = newPairingId,
): Connection[] {
  const known = list.find((item) => item.url === added.url);
  const others = list.filter((item) => item.url !== added.url);
  const id = known?.token === added.token ? known.id : newId();
  return [named({ ...added, id }, added.name ?? known?.name), ...others].slice(0, MAX_SERVERS);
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
