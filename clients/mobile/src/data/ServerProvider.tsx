import type { DeviceStatus } from '@homora/device-contract';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { AppState } from 'react-native';
import { wearSync } from '../../modules/wear-sync';
import {
  clearWidgets,
  refreshWidgets,
  showOnWidgets,
  startBackgroundRefresh,
  stopBackgroundRefresh,
} from '../features/widgets/background';
import { clearAlerts, recordSeen } from '../features/notifications/alerts';
import type { Connection, FetchFailure } from './api';
import { clearAnswer, loadAnswer } from './cache';
import { clearFavorites, loadFavorites, saveFavorites } from './favorites';
import {
  addConnection,
  removeConnection,
  renameConnection,
  sameConnection,
  selectConnection,
} from './connections';
import { loadPreferences, savePreferences } from './preferences';
import { loadConnections, saveConnections } from './storage';
import { syncStatus } from './sync';

const POLL_MS = 30_000;

/** Optional steps must not keep the person from connecting or disconnecting. */
const attempt = (step: Promise<unknown> | undefined) =>
  step?.catch((error: unknown) => console.warn(error));

type Server = {
  /** `undefined` while the stored connection is being read. */
  connection: Connection | null | undefined;
  /** The last answer of the server, possibly older than the latest attempt. */
  status: DeviceStatus | null;
  /** Why the latest attempt failed, if it did. */
  failure: FetchFailure | null;
  /** Favorites chosen on this phone; null while the pins of the web are used. */
  favorites: readonly number[] | null;
  setFavorites: (ids: number[]) => void;
  refresh: () => Promise<void>;
  /** Every stored server; the first one is in use. */
  servers: readonly Connection[];
  /** Adds a server and puts it in use. */
  connect: (connection: Connection) => Promise<void>;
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
  const [servers, setServers] = useState<readonly Connection[] | undefined>(undefined);
  const [status, setStatus] = useState<DeviceStatus | null>(null);
  const [failure, setFailure] = useState<FetchFailure | null>(null);
  const [favorites, setChosenFavorites] = useState<readonly number[] | null>(null);
  const connection = servers && (servers[0] ?? null);

  useEffect(() => {
    void loadConnections().then((stored) => {
      const [active] = stored;
      setStatus(active ? loadAnswer(active.url) : null);
      setChosenFavorites(active ? loadFavorites(active.url) : null);
      setServers(stored);
      if (active) void attempt(startBackgroundRefresh());
      else {
        // Nothing read with an earlier connection stays behind.
        clearAnswer();
        clearWidgets();
      }
      return null;
    });
  }, []);

  const refresh = useCallback(async () => {
    if (!connection) return;
    const result = await syncStatus(connection);
    if (!result) return;
    showOnWidgets(result, connection.url);
    if (result.ok && AppState.currentState === 'active') recordSeen(connection.url, result.status);
    if (result.ok) setStatus(result.status);
    else if (result.failure === 'unauthorized') setStatus(null);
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
      if (changed) clearAnswer();
      await saveConnections(next);
      if (changed) {
        // After the list, so that an answer still arriving cannot write it again.
        clearAnswer();
        // A group belongs to the server being left.
        if (loadPreferences().widgets.kind === 'group')
          savePreferences({ widgets: { kind: 'all' } });
        setStatus(null);
        setFailure(null);
        setChosenFavorites(active ? loadFavorites(active.url) : null);
        clearWidgets();
        await attempt(clearAlerts());
        if (active) {
          void attempt(startBackgroundRefresh());
          void attempt(wearSync?.send(active.url, active.token));
        } else {
          void attempt(stopBackgroundRefresh());
          void attempt(wearSync?.clear());
        }
      }
      setServers(next);
    },
    [connection],
  );

  const connect = useCallback(
    (added: Connection) => store(addConnection(servers ?? [], added)),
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
    else saveFavorites(connection.url, null);
  }, [connection, servers, store]);

  const setFavorites = useCallback(
    (ids: number[]) => {
      if (!connection) return;
      saveFavorites(connection.url, ids);
      setChosenFavorites(ids);
      void attempt(refreshWidgets());
    },
    [connection],
  );

  const value = useMemo(
    () => ({
      connection,
      status,
      failure,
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
