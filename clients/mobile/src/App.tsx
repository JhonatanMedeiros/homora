import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { wearSync } from '../modules/wear-sync';
import type { Connection } from './api';
import { ConnectScreen } from './ConnectScreen';
import { clearWidgets, startBackgroundRefresh, stopBackgroundRefresh } from './refresh';
import { clearConnection, loadConnection, saveConnection } from './storage';
import { StatusScreen } from './StatusScreen';
import { colors } from './theme';

/** Optional steps must not keep the person from connecting or disconnecting. */
const attempt = (step: Promise<unknown> | undefined) =>
  step?.catch((error: unknown) => console.warn(error));

export default function App() {
  // `undefined` while the stored connection is being read.
  const [connection, setConnection] = useState<Connection | null | undefined>(undefined);

  useEffect(() => {
    void loadConnection().then((stored) => {
      setConnection(stored);
      if (stored) void attempt(startBackgroundRefresh());
      else clearWidgets();
    });
  }, []);

  async function connect(value: Connection) {
    await saveConnection(value);
    setConnection(value);
    void attempt(startBackgroundRefresh());
    void attempt(wearSync?.send(value.url, value.token));
  }

  async function disconnect() {
    await clearConnection();
    setConnection(null);
    clearWidgets();
    void attempt(stopBackgroundRefresh());
    void attempt(wearSync?.clear());
  }

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.screen}>
        {/* Expo names the color of the system icons `style`. */}
        {/* oxlint-disable-next-line react/style-prop-object */}
        <StatusBar style="light" />
        {connection === undefined ? null : connection === null ? (
          <ConnectScreen onConnected={(value) => void connect(value)} />
        ) : (
          <StatusScreen connection={connection} onDisconnect={() => void disconnect()} />
        )}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({ screen: { flex: 1, backgroundColor: colors.background } });
