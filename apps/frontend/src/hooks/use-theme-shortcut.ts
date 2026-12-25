import { toast } from 'sonner';
import { useScheduledTheme, useTheme } from '@/hooks/use-theme';
import { formatBrowserTime, useI18n } from '@/i18n';

export function useThemeShortcut() {
  const { t } = useI18n();
  const { theme, toggleTheme } = useTheme();
  const { overrideUntil, nextChange } = useScheduledTheme();

  let label = t('theme.toggle');
  if (overrideUntil !== null) {
    label = t('theme.shortcut.resume');
  } else if (nextChange !== null) {
    const next = theme === 'light' ? 'dark' : 'light';
    label = t(`theme.shortcut.${next}Until`, { time: formatBrowserTime(nextChange) });
  }

  const activate = () => {
    const change = toggleTheme();
    if (!change) return;
    const message =
      change.until === null
        ? t('theme.shortcut.resumed')
        : t(`theme.shortcut.${change.theme}Active`, { time: formatBrowserTime(change.until) });
    toast.success(message, { id: 'scheduled-theme' });
  };

  return { theme, label, activate };
}
