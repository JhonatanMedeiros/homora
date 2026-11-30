import { nativeDark, type NativeColors } from '@homora/design-tokens';
import { createContext, useContext, useMemo, type ReactNode } from 'react';

type Theme = { colors: NativeColors; dark: boolean };

const ThemeContext = createContext<Theme | null>(null);

export function useTheme() {
  const theme = useContext(ThemeContext);
  if (!theme) throw new Error('ThemeProvider is missing');
  return theme;
}

/** Styles that follow the theme: `make` receives its colors and is called again when they change. */
export function useStyles<T>(make: (colors: NativeColors) => T) {
  const { colors } = useTheme();
  return useMemo(() => make(colors), [colors, make]);
}

const DARK: Theme = { colors: nativeDark, dark: true };

export function ThemeProvider({ children }: { children: ReactNode }) {
  return <ThemeContext value={DARK}>{children}</ThemeContext>;
}
