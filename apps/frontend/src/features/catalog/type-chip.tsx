import { type LinkColor } from '@homora/shared';
import { LINK_COLOR_CLASS } from '@/lib/service-links';
import { cn } from '@homora/ui/lib/utils';

export function TypeChip({
  name,
  color,
  className,
}: {
  name: string;
  color: LinkColor;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-block max-w-full truncate rounded-sm px-1.5 py-0.5 text-[0.625rem] leading-none font-semibold tracking-wider uppercase',
        LINK_COLOR_CLASS[color],
        className,
      )}
    >
      {name}
    </span>
  );
}
