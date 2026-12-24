import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n/index';
import { paletteCommands } from './palette-commands';
import type { Props } from './palette-types';

/** Every command of the palette, built for what is on screen now. */
export function usePaletteCommands(props: Props) {
  const { mode: themeMode, setMode: setThemeMode } = useTheme();
  const { locale } = useI18n();
  const firstDownService =
    props.services.find(
      (item) => props.statuses[item.id]?.status === 'unavailable' && !props.blockedIds.has(item.id),
    ) ?? null;
  return paletteCommands({ ...props, setThemeMode, themeMode, locale, firstDownService });
}
