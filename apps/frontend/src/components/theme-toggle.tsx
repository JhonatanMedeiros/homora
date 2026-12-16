import { Contrast } from 'lucide-react';
import { Button } from '@homora/ui/button';
import { cn } from '@homora/ui/lib/utils';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

export function ThemeToggle({ className }: { className?: string }) {
  const { theme, toggleTheme } = useTheme();
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      className={className}
      onClick={toggleTheme}
      aria-label={t('theme.toggle')}
    >
      <Contrast
        className={cn(
          'transition-transform duration-300 ease-[var(--ease-out-expo)]',
          theme === 'light' && 'rotate-180',
        )}
      />
    </Button>
  );
}
