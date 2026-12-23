import type { DeviceStatus } from '@homora/device-contract';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { AppState } from 'react-native';
import { recordSeen } from '../features/notifications/alerts';
import type { Connection, FetchFailure, Server as NewServer } from './api';
import { isExpired } from './history';
import { history, purgeHistory } from './offline-history';
import { clearFavorites, loadFavorites, saveFavorites } from './favorites';
import {
  addConnection,
  removeConnection,
  renameConnection,
  sameConnection,
  selectConnection,
} from './connections';
import { beginBackgroundRefresh, leaveServer, redrawWidgets, showStored, forgetLeft, revokeRemovedReviewCredentials } from './server-effects';
import { loadConnections, saveConnections } from './storage';
import { connectionChanged, syncStatus } from './sync';

const POLL_MS = 30_000;

type Server = {
  /** `undefined` while the stored connection is being read. */
  connection: Connection | null | undefined;
  /** The last answer of the server, possibly older than the latest attempt. */
  status: DeviceStatus | null;
  /** Why the latest attempt failed, if it did. */
  failure: FetchFailure | null;
  /** True while `status` is how things were, not how they are. */
  stale: boolean;
  /** Erases the offline history, and drops it from the screen. */
  clearHistory: () => void;
  /** Favorites chosen on this phone; null while the pins of the web are used. */
  favorites: readonly number[] | null;
  setFavorites: (ids: number[]) => void;
  refresh: () => Promise<void>;
  /** Every stored server; the first one is in use. */
  servers: readonly Connection[];
  /** Adds a server and puts it in use. */
  connect: (server: NewServer) => Promise<void>;
  select: (url: string) => Promise<void>;
  rename: (url: string, name: string) => Promise<void>;
  /** Removes the server in use; the next one takes its place. */
  disconnect: () => Promise<void>;
};

const NO_SERVERS: readonly Connection[] = [];

const ServerContext = createContext<Server | null>(null);

export function useServer() {
  const server = useContext(ServerContext);
  if (!server) throw new Error('ServerProvider is missing');
  return server;
}

export function ServerProvider({ children }: { children: ReactNode }) {
  const [servers, setServers] = useState<readonly Connection[] | undefined>();
  const [status, setStatus] = useState<DeviceStatus | null>(null);
  const [failure, setFailure] = useState<FetchFailure | null>(null);
  const [favorites, setChosenFavorites] = useState<readonly number[] | null>(null);
  const connection = servers && (servers[0] ?? null);
  /** When the phone received `status`, and whether it did in this run of the app. */
  const received = useRef(0);
  const [fresh, setFresh] = useState(false);

  useEffect(() => {
    void loadConnections().then((stored) => {
      const [active] = stored;
      const saved = active ? history.load(active.id).status : undefined;
      received.current = saved?.at ?? 0;
      setStatus(saved?.value ?? null);
      setChosenFavorites(active ? loadFavorites(active.id) : null);
      setServers(stored);
      showStored(stored);
      if (active) beginBackgroundRefresh();
      return null;
    });
  }, []);

  const refresh = useCallback(async () => {
    if (!connection) return;
    const result = await syncStatus(connection);
    if (!result) return;
    if (result.ok && AppState.currentState === 'active') recordSeen(connection, result.status);
    // A revoked token also erased the favorites.
    if (!result.ok && result.revoked) setChosenFavorites(null);
    if (result.ok) {
      received.current = Date.now();
      setStatus(result.status);
    }
    // What passed the age limit leaves the screen too.
    else if (result.failure === 'unauthorized' || isExpired(received.current, Date.now()))
      setStatus(null);
    setFresh(result.ok);
    setFailure(result.ok ? null : result.failure);
  }, [connection]);

  useEffect(() => {
    // Polls only while the app is on screen; the background task covers the widgets.
    const tick = () => {
      if (AppState.currentState === 'active') void refresh();
    };
    // Status is stored only after the sync. Awaiting it keeps that update out of this effect.
    void (async () => {
      await refresh();
    })();
    const timer = setInterval(tick, POLL_MS);
    const subscription = AppState.addEventListener('change', tick);
    return () => {
      clearInterval(timer);
      subscription.remove();
    };
  }, [refresh]);

  /**
   * Stores the list and, when another server or token comes into use, drops what belonged to the
   * previous one: its answer, notifications and widgets. The watch follows the server in use.
   */
  const store = useCallback(
    async (next: Connection[]) => {
      const [active] = next;
      const changed = !active || !connection || !sameConnection(active, connection);
      await revokeRemovedReviewCredentials(servers ?? [], next);
      if (changed) connectionChanged();
      await saveConnections(next);
      forgetLeft(servers ?? [], next);
      if (changed) {
        // After the list, so that an answer still arriving cannot write it again.
        connectionChanged();
        setStatus(null);
        setFresh(false);
        setFailure(null);
        setChosenFavorites(active ? loadFavorites(active.id) : null);
        await leaveServer(next);
      }
      setServers(next);
    },
    [connection, servers],
  );

  const connect = useCallback(
    (added: NewServer) => store(addConnection(servers ?? [], added)),
    [servers, store],
  );

  const select = useCallback(
    (url: string) => store(selectConnection(servers ?? [], url)),
    [servers, store],
  );

  const rename = useCallback(
    (url: string, name: string) => store(renameConnection(servers ?? [], url, name)),
    [servers, store],
  );

  const disconnect = useCallback(async () => {
    if (!connection) return;
    const next = removeConnection(servers ?? [], connection.url);
    await store(next);
    if (next.length === 0) clearFavorites();
  }, [connection, servers, store]);

  const setFavorites = useCallback(
    (ids: number[]) => {
      if (!connection) return;
      saveFavorites(connection.id, ids);
      setChosenFavorites(ids);
      redrawWidgets();
    },
    [connection],
  );

  const clearHistory = useCallback(() => {
    purgeHistory();
    if (!fresh) setStatus(null);
  }, [fresh]);

  const stale = status !== null && (failure !== null || !fresh);
  const value = useMemo(
    () => ({
      connection,
      status,
      failure,
      stale,
      clearHistory,
      favorites,
      setFavorites,
      refresh,
      servers: servers ?? NO_SERVERS,
      connect,
      select,
      rename,
      disconnect,
    }),
    [
      connection,
      status,
      failure,
      stale,
      clearHistory,
      favorites,
      setFavorites,
      refresh,
      servers,
      connect,
      select,
      rename,
      disconnect,
    ],
  );
  return <ServerContext value={value}>{children}</ServerContext>;
}
