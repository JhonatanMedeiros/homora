import type { MouseEvent } from 'react';
import { cn } from '@homora/ui/lib/utils';
import { t } from '@/i18n';

export function BrandGlyph({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" aria-hidden="true" className="shrink-0">
      <path d="M14 3.4 22.36 8.23 14 13.05 5.64 8.23Z" fill="currentColor" />
      <path d="M4.82 9.65 13.18 14.48v9.65L4.82 19.3Z" fill="currentColor" />
      <path
        d="M23.18 9.65v9.65l-8.36 4.83v-9.65Z"
        className="fill-primary drop-shadow-[0_0_3px_var(--primary)]"
      />
    </svg>
  );
}

export function BrandMark({
  className,
  compact,
  iconOnly,
  onNavigate,
}: {
  className?: string;
  compact?: boolean;
  /** Only the mark, with the name kept for screen readers. */
  iconOnly?: boolean;
  onNavigate?: () => void;
}) {
  function handleClick(event: MouseEvent<HTMLAnchorElement>) {
    if (!onNavigate) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0)
      return;
    event.preventDefault();
    onNavigate();
  }

  return (
    <a
      href="/"
      aria-label={t('brand.home')}
      onClick={handleClick}
      className={cn(
        'inline-flex items-center gap-2.5 rounded-md pointer-coarse:min-h-11 text-lg font-semibold tracking-tight outline-none focus-visible:ring-2 focus-visible:ring-ring',
        className,
      )}
    >
      <BrandGlyph />
      <span className={iconOnly ? 'sr-only' : compact ? 'max-sm:sr-only' : undefined}>Homora</span>
    </a>
  );
}
