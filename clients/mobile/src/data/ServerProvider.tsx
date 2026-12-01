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
import { savePreferences } from './preferences';
import { clearConnection, loadConnection, saveConnection } from './storage';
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
  connect: (connection: Connection) => Promise<void>;
  disconnect: () => Promise<void>;
};

const ServerContext = createContext<Server | null>(null);

export function useServer() {
  const server = useContext(ServerContext);
  if (!server) throw new Error('ServerProvider is missing');
  return server;
}

export function ServerProvider({ children }: { children: ReactNode }) {
  const [connection, setConnection] = useState<Connection | null | undefined>(undefined);
  const [status, setStatus] = useState<DeviceStatus | null>(null);
  const [failure, setFailure] = useState<FetchFailure | null>(null);
  const [favorites, setChosenFavorites] = useState<readonly number[] | null>(null);

  useEffect(() => {
    void loadConnection().then((stored) => {
      setStatus(stored ? loadAnswer(stored.url) : null);
      setChosenFavorites(stored ? loadFavorites(stored.url) : null);
      setConnection(stored);
      if (stored) void attempt(startBackgroundRefresh());
      else {
        // Nothing read with an earlier connection stays behind.
        clearAnswer();
        clearWidgets();
      }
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
    void refresh();
    const timer = setInterval(tick, POLL_MS);
    const subscription = AppState.addEventListener('change', tick);
    return () => {
      clearInterval(timer);
      subscription.remove();
    };
  }, [refresh]);

  const connect = useCallback(async (value: Connection) => {
    clearAnswer();
    await saveConnection(value);
    setStatus(null);
    setFailure(null);
    setChosenFavorites(loadFavorites(value.url));
    setConnection(value);
    void attempt(startBackgroundRefresh());
    void attempt(wearSync?.send(value.url, value.token));
  }, []);

  const disconnect = useCallback(async () => {
    await clearConnection();
    // After the connection, so that an answer still arriving cannot write it again.
    clearAnswer();
    clearFavorites();
    // A group belongs to the server being left.
    savePreferences({ widgets: { kind: 'all' } });
    setStatus(null);
    setFailure(null);
    setChosenFavorites(null);
    setConnection(null);
    clearWidgets();
    void attempt(stopBackgroundRefresh());
    void attempt(clearAlerts());
    void attempt(wearSync?.clear());
  }, []);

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
      connect,
      disconnect,
    }),
    [connection, status, failure, favorites, setFavorites, refresh, connect, disconnect],
  );
  return <ServerContext value={value}>{children}</ServerContext>;
}
