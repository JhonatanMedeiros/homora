import { mobileDark, mobileLight, type MobileColors } from '@homora/design-tokens';
import * as SystemUI from 'expo-system-ui';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Appearance, useColorScheme } from 'react-native';
import { loadPreferences, savePreferences } from '../data/preferences';
import type { ThemePreference } from '../data/preference-values';

/** Bottom space reserved on tab screens so scrolling content clears the floating dock. */
export const DOCK_CLEARANCE = 104;

type Theme = {
  colors: MobileColors;
  dark: boolean;
  preference: ThemePreference;
  setPreference: (preference: ThemePreference) => void;
};

const ThemeContext = createContext<Theme | null>(null);

export function useTheme() {
  const theme = useContext(ThemeContext);
  if (!theme) throw new Error('ThemeProvider is missing');
  return theme;
}

/** Styles that follow the theme: `make` receives its colors and is called again when they change. */
export function useStyles<T>(make: (colors: MobileColors) => T) {
  const { colors } = useTheme();
  return useMemo(() => make(colors), [colors, make]);
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [preference, setStored] = useState(() => loadPreferences().theme);
  const system = useColorScheme();
  const dark = preference === 'system' ? system !== 'light' : preference === 'dark';
  const colors = dark ? mobileDark : mobileLight;

  useEffect(() => {
    // Native dialogs and system bars follow the choice too.
    Appearance.setColorScheme(preference === 'system' ? 'unspecified' : preference);
  }, [preference]);

  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(colors.background);
  }, [colors]);

  const value = useMemo(
    () => ({
      colors,
      dark,
      preference,
      setPreference: (next: ThemePreference) => {
        savePreferences({ theme: next });
        setStored(next);
      },
    }),
    [colors, dark, preference],
  );
  return <ThemeContext value={value}>{children}</ThemeContext>;
}
