import { type LinkColor } from '@homora/shared';
import { LINK_COLOR_CLASS } from '@/lib/service-links';
import { cn } from '@homora/ui/lib/utils';
import { type MessageKey } from '@/i18n';

export const SUGGESTION_KEY: Record<string, MessageKey> = {
  public: 'linkType.suggest.public',
  lan: 'linkType.suggest.lan',
  admin: 'linkType.suggest.admin',
  docs: 'linkType.suggest.docs',
};

export const COLOR_KEY: Record<LinkColor, MessageKey> = {
  neutral: 'linkColor.neutral',
  ember: 'linkColor.ember',
  green: 'linkColor.green',
  blue: 'linkColor.blue',
  violet: 'linkColor.violet',
  pink: 'linkColor.pink',
  teal: 'linkColor.teal',
  yellow: 'linkColor.yellow',
};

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
