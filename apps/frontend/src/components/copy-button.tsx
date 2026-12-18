import { useEffect, useState, type ComponentProps } from 'react';
import { Check, Copy } from 'lucide-react';
import { Button } from '@homora/ui/button';
import { cn } from '@homora/ui/lib/utils';
import { t } from '@/i18n';

/** Copies `text` to the clipboard and confirms with a green check for two seconds. */
export function CopyButton({
  text,
  label,
  doneLabel,
  iconOnly = false,
  onFailed,
  className,
  ...props
}: {
  text: string;
  label: string;
  doneLabel?: string;
  iconOnly?: boolean;
  onFailed?: () => void;
} & Omit<ComponentProps<typeof Button>, 'onClick' | 'children'>) {
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (!done) return;
    const timer = window.setTimeout(() => setDone(false), 2000);
    return () => window.clearTimeout(timer);
  }, [done]);
  const currentLabel = done ? (doneLabel ?? t('settings.copied')) : label;
  return (
    <Button
      type="button"
      variant="outline"
      size={iconOnly ? 'icon-sm' : undefined}
      aria-label={iconOnly ? currentLabel : undefined}
      title={iconOnly ? currentLabel : undefined}
      className={cn(done && 'text-success hover:text-success', className)}
      {...props}
      onClick={() => {
        void (async () => {
          try {
            await navigator.clipboard.writeText(text);
            setDone(true);
          } catch {
            onFailed?.();
          }
        })();
      }}
    >
      {done ? (
        <Check
          key="done"
          className="motion-icon-pop"
          data-icon={iconOnly ? undefined : 'inline-start'}
          aria-hidden="true"
        />
      ) : (
        <Copy key="copy" data-icon={iconOnly ? undefined : 'inline-start'} aria-hidden="true" />
      )}
      {!iconOnly && <span>{currentLabel}</span>}
    </Button>
  );
}
