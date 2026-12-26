import { Stack } from 'expo-router';
import {
  DarkTheme,
  DefaultTheme,
  ThemeProvider as NavigationTheme,
} from 'expo-router/react-navigation';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ServerProvider, useServer } from '../data/ServerProvider';
import { useNotificationLink } from '../features/notifications/useNotificationLink';
import { clearStaleUpdateApks } from '../features/updates/clearStaleApks';
import { ThemeProvider, useTheme } from '../ui/theme';

/** A link straight to a screen keeps the tabs under it, so that Back stays in the app. */
export const unstable_settings = { anchor: '(tabs)' };

function Screens() {
  const { connection } = useServer();
  const { colors, dark } = useTheme();
  useNotificationLink(Boolean(connection));
  const base = dark ? DarkTheme : DefaultTheme;
  const theme = {
    ...base,
    colors: {
      ...base.colors,
      primary: colors.ember,
      background: colors.background,
      card: colors.card,
      text: colors.ink,
      border: colors.border,
      notification: colors.down,
    },
  };
  return (
    <NavigationTheme value={theme}>
      {/* Expo names the color of the system icons `style`. */}
      <StatusBar style={dark ? 'light' : 'dark'} />
      {/* Nothing is drawn until the stored connection is read, to avoid showing the wrong screen. */}
      {connection === undefined ? null : (
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Protected guard={connection !== null}>
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="service/[id]" />
            <Stack.Screen name="network" />
            <Stack.Screen name="proposal/[id]" />
            <Stack.Screen name="add-server" />
          </Stack.Protected>
          <Stack.Protected guard={connection === null}>
            <Stack.Screen name="connect" />
          </Stack.Protected>
        </Stack>
      )}
    </NavigationTheme>
  );
}

export default function RootLayout() {
  useEffect(() => {
    clearStaleUpdateApks();
  }, []);
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <ServerProvider>
          <Screens />
        </ServerProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
