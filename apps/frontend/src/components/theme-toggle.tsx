import { Contrast } from 'lucide-react';
import { Button } from '@homora/ui/button';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@homora/ui/tooltip';
import { cn } from '@homora/ui/lib/utils';
import { useThemeShortcut } from '@/hooks/use-theme-shortcut';

export function ThemeToggle({ className }: { className?: string }) {
  const { theme, label, activate } = useThemeShortcut();
  return (
    <TooltipProvider delayDuration={200}>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className={className}
            onClick={activate}
            aria-label={label}
          >
            <Contrast
              aria-hidden="true"
              className={cn(
                'transition-transform duration-300 ease-[var(--ease-out-expo)] motion-reduce:transition-none',
                theme === 'light' && 'rotate-180',
              )}
            />
          </Button>
        </TooltipTrigger>
        <TooltipContent side="right" sideOffset={8}>
          {label}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
